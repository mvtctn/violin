import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { getMasterKey } from "@/lib/secrets";
import { getSecret, revokeSecret, setSecret } from "@/lib/secrets-db";
import {
  DEFAULT_EMAIL_CONFIG,
  invalidateMailConfigCache,
  parseEmailConfig,
  sendMail,
  type EmailServiceConfig,
  type ResendDnsRecord,
} from "@/lib/mailer";
import { SITE_URL } from "@/lib/seo";
import { escapeHtml } from "@/lib/escape-html";

export const dynamic = "force-dynamic";

type ResendDomainObj = {
  id: string;
  name: string;
  status: string;
  records?: { record?: string; type?: string; name?: string; value?: string; ttl?: string; status?: string; priority?: number }[];
};

function normalizeDnsRecords(raw?: ResendDomainObj["records"]): ResendDnsRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((r) => ({
    record: r.record ?? "",
    type: r.type ?? "",
    name: r.name ?? "",
    value: r.value ?? "",
    ttl: r.ttl ?? "Auto",
    status: r.status ?? "",
    priority: r.priority,
  }));
}

function normalizeDomainStatus(s: string | undefined): EmailServiceConfig["domainStatus"] {
  const v = (s ?? "").toLowerCase();
  if (v === "verified") return "verified";
  if (v === "pending" || v === "temporary_failure") return "pending";
  if (v === "failed") return "failed";
  if (v === "not_started") return "not_started";
  return "unknown";
}

async function ensureEmailProviderRow() {
  const db = sql();
  let [row] = await db<{ id: string; enabled: boolean; config: Record<string, unknown>; health_status: string; last_checked_at: string | null }[]>`
    SELECT id, enabled, config, health_status, last_checked_at::text
    FROM service_providers
    WHERE kind = 'email' AND is_default = true
    ORDER BY (lower(name) = 'resend') DESC, updated_at DESC
    LIMIT 1`;
  if (!row) {
    [row] = await db<{ id: string; enabled: boolean; config: Record<string, unknown>; health_status: string; last_checked_at: string | null }[]>`
      INSERT INTO service_providers (kind, name, enabled, is_default, config, secret_ref, health_status)
      VALUES ('email', 'Resend', false, true, ${JSON.stringify(DEFAULT_EMAIL_CONFIG)}::text::jsonb, 'resend_api_key', 'unconfigured')
      RETURNING id, enabled, config, health_status, last_checked_at::text`;
  }
  return row;
}

async function updateEmailConfig(providerId: string, nextCfg: EmailServiceConfig, extra?: { enabled?: boolean; health?: string }) {
  const db = sql();
  if (extra?.enabled !== undefined && extra?.health) {
    await db`
      UPDATE service_providers
      SET config = ${JSON.stringify(nextCfg)}::text::jsonb,
          enabled = ${extra.enabled},
          health_status = ${extra.health},
          last_checked_at = now(),
          updated_at = now()
      WHERE id = ${providerId}`;
  } else if (extra?.enabled !== undefined) {
    await db`
      UPDATE service_providers
      SET config = ${JSON.stringify(nextCfg)}::text::jsonb,
          enabled = ${extra.enabled},
          updated_at = now()
      WHERE id = ${providerId}`;
  } else if (extra?.health) {
    await db`
      UPDATE service_providers
      SET config = ${JSON.stringify(nextCfg)}::text::jsonb,
          health_status = ${extra.health},
          last_checked_at = now(),
          updated_at = now()
      WHERE id = ${providerId}`;
  } else {
    await db`
      UPDATE service_providers
      SET config = ${JSON.stringify(nextCfg)}::text::jsonb,
          updated_at = now()
      WHERE id = ${providerId}`;
  }
  invalidateMailConfigCache();
}

function getMasterKeyState(): "ok" | "missing" | "invalid" {
  const raw = process.env.APP_SECRETS_KEY;
  if (!raw) return "missing";
  return getMasterKey() ? "ok" : "invalid";
}

export async function GET(req: Request) {
  // owner, admin, support can view status (owner alone can edit via POST)
  const s = await requireAdminApi(req, "overview", { write: false });
  if (s instanceof Response) return s;
  if (!["owner", "admin", "support"].includes(s.role)) {
    return json({ error: "not_found" }, 404);
  }

  const db = sql();
  const row = await ensureEmailProviderRow();
  const cfg = parseEmailConfig(row.config);
  const masterKeyState = getMasterKeyState();

  const keyInfo = await getSecret("resend_api_key");
  const whInfo = await getSecret("resend_webhook_secret");

  if (keyInfo.status === "decrypt_failed") {
    await writeAdminAudit(s.user.id, "email_key_decrypt_failed", "resend_api_key", {}, req);
  }

  const [stats7] = await db<{
    sent: number; delivered: number; bounced: number; complained: number; failed: number; suppressed: number;
  }[]>`
    SELECT
      count(*) FILTER (WHERE status = 'sent')::int AS sent,
      count(*) FILTER (WHERE status = 'delivered')::int AS delivered,
      count(*) FILTER (WHERE status = 'bounced')::int AS bounced,
      count(*) FILTER (WHERE status = 'complained')::int AS complained,
      count(*) FILTER (WHERE status = 'failed')::int AS failed,
      count(*) FILTER (WHERE status = 'suppressed')::int AS suppressed
    FROM email_log
    WHERE created_at >= now() - interval '7 days'`;

  const [stats30] = await db<{
    sent: number; delivered: number; bounced: number; complained: number; failed: number; suppressed: number;
  }[]>`
    SELECT
      count(*) FILTER (WHERE status = 'sent')::int AS sent,
      count(*) FILTER (WHERE status = 'delivered')::int AS delivered,
      count(*) FILTER (WHERE status = 'bounced')::int AS bounced,
      count(*) FILTER (WHERE status = 'complained')::int AS complained,
      count(*) FILTER (WHERE status = 'failed')::int AS failed,
      count(*) FILTER (WHERE status = 'suppressed')::int AS suppressed
    FROM email_log
    WHERE created_at >= now() - interval '30 days'`;

  const [whStats] = await db<{ last_event_at: string | null; cnt_24h: number }[]>`
    SELECT
      max(received_at)::text AS last_event_at,
      count(*) FILTER (WHERE received_at >= now() - interval '24 hours')::int AS cnt_24h
    FROM email_webhook_events`;

  const [supCnt] = await db<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM email_suppressions`;

  const recentLogs = await db`
    SELECT id, recipient_hint, template, subject, status, provider_id, error_code, error_detail, created_at::text
    FROM email_log
    ORDER BY created_at DESC LIMIT 30`;

  const suppressions = await db`
    SELECT email_hash, email_hint, reason, created_at::text
    FROM email_suppressions
    ORDER BY created_at DESC LIMIT 50`;

  const step1 = keyInfo.status === "ok";
  const step2 = Boolean(cfg.domain) && (cfg.domainStatus === "verified" || cfg.domainManualVerified);
  const step3 = Boolean(cfg.fromName && cfg.fromLocal && cfg.domain);
  const step4 = step1 && step2 && step3 && Boolean(cfg.lastTestOkAt);

  return json({
    canEdit: s.role === "owner",
    masterKeyState,
    enabled: row.enabled,
    healthStatus: row.health_status,
    key: {
      present: keyInfo.status !== "missing",
      status: keyInfo.status,
      masked: keyInfo.last4 ? `re_••••${keyInfo.last4}` : null,
      last4: keyInfo.last4,
      scope: cfg.keyScope,
      createdAt: keyInfo.createdAt,
      rotatedAt: keyInfo.rotatedAt,
    },
    webhook: {
      url: `${SITE_URL}/api/webhooks/resend`,
      secretPresent: whInfo.status !== "missing",
      secretStatus: whInfo.status,
      secretMasked: whInfo.last4 ? `whsec_••••${whInfo.last4}` : null,
      lastEventAt: whStats?.last_event_at ?? null,
      events24h: whStats?.cnt_24h ?? 0,
    },
    config: cfg,
    steps: { step1, step2, step3, step4 },
    stats: {
      d7: stats7 ?? { sent: 0, delivered: 0, bounced: 0, complained: 0, failed: 0, suppressed: 0 },
      d30: stats30 ?? { sent: 0, delivered: 0, bounced: 0, complained: 0, failed: 0, suppressed: 0 },
    },
    suppressionsCount: supCnt?.cnt ?? 0,
    recentLogs,
    suppressions,
    ownerEmailHint: s.user.email ?? null,
  });
}

const hostnameRegex = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const localPartRegex = /^[a-z0-9._+-]{1,64}$/i;

const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("saveKey"), apiKey: z.string().trim().min(10).max(200) }),
  z.object({ action: z.literal("deleteKey"), confirm: z.string() }),
  z.object({ action: z.literal("saveDomain"), domain: z.string().trim().min(3).max(120) }),
  z.object({ action: z.literal("checkDomain") }),
  z.object({ action: z.literal("addDomain"), confirm: z.string() }),
  z.object({ action: z.literal("verifyDomain") }),
  z.object({ action: z.literal("setManualVerified"), verified: z.boolean() }),
  z.object({
    action: z.literal("saveSender"),
    fromName: z.string().trim().min(1).max(60),
    fromLocal: z.string().trim().min(1).max(64),
    replyTo: z.string().trim().max(120).optional().default(""),
  }),
  z.object({ action: z.literal("sendTest") }),
  z.object({ action: z.literal("toggleEnabled"), enabled: z.boolean() }),
  z.object({ action: z.literal("saveWebhookSecret"), secret: z.string().trim().min(12).max(200) }),
  z.object({ action: z.literal("deleteWebhookSecret") }),
  z.object({ action: z.literal("removeSuppression"), emailHash: z.string().length(64) }),
]);

export async function POST(req: Request) {
  // ONLY owner, CSRF checked, fresh JWT (< 15 min) for every write action
  const s = await requireAdminApi(req, "secrets:manage", { write: true, fresh: true });
  if (s instanceof Response) return s;

  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;

  const row = await ensureEmailProviderRow();
  const cfg = parseEmailConfig(row.config);

  if (d.action === "saveKey") {
    if (!getMasterKey()) return json({ error: "master_key_missing" }, 409);
    if (!/^re_[A-Za-z0-9_-]{8,}$/.test(d.apiKey)) {
      return json({ error: "invalid_key_format" }, 400);
    }

    // Read-only probe against Resend
    let scope: "full" | "send_only" = "full";
    try {
      const resp = await fetch("https://api.resend.com/domains", {
        method: "GET",
        headers: { Authorization: `Bearer ${d.apiKey}` },
      });
      if (resp.ok) {
        scope = "full";
      } else if (resp.status === 401 || resp.status === 403) {
        const bodyText = (await resp.text().catch(() => "")).toLowerCase();
        if (bodyText.includes("restricted_api_key")) {
          scope = "send_only";
        } else {
          return json({ error: "invalid_api_key" }, 400);
        }
      } else {
        return json({ error: "resend_unreachable" }, 502);
      }
    } catch {
      return json({ error: "resend_unreachable" }, 502);
    }

    const saved = await setSecret("resend_api_key", d.apiKey, s.user.id);
    const nextCfg: EmailServiceConfig = {
      ...cfg,
      keyScope: scope,
      lastError: null,
    };
    await updateEmailConfig(row.id, nextCfg, { health: "ok" });
    await writeAdminAudit(s.user.id, "resend_key_saved", "resend_api_key", { last4: saved.last4, scope }, req);
    return json({ ok: true, masked: `re_••••${saved.last4}`, scope });
  }

  if (d.action === "deleteKey") {
    if (d.confirm.trim().toUpperCase() !== "RESEND") return json({ error: "confirm_mismatch" }, 400);
    await revokeSecret("resend_api_key");
    const nextCfg: EmailServiceConfig = {
      ...cfg,
      keyScope: "unknown",
      lastTestOkAt: null,
      lastTestProviderId: null,
    };
    await updateEmailConfig(row.id, nextCfg, { enabled: false, health: "unconfigured" });
    await writeAdminAudit(s.user.id, "resend_key_deleted", "resend_api_key", {}, req);
    return json({ ok: true });
  }

  if (d.action === "saveDomain") {
    const dom = d.domain.toLowerCase();
    if (!hostnameRegex.test(dom)) return json({ error: "invalid_domain" }, 400);
    const nextCfg: EmailServiceConfig = {
      ...cfg,
      domain: dom,
      domainId: dom === cfg.domain ? cfg.domainId : null,
      domainStatus: dom === cfg.domain ? cfg.domainStatus : "not_started",
      domainRecords: dom === cfg.domain ? cfg.domainRecords : [],
      domainManualVerified: dom === cfg.domain ? cfg.domainManualVerified : false,
      lastTestOkAt: dom === cfg.domain ? cfg.lastTestOkAt : null,
    };
    await updateEmailConfig(row.id, nextCfg, dom === cfg.domain ? undefined : { enabled: false });
    await writeAdminAudit(s.user.id, "resend_domain_saved", row.id, { domain: dom }, req);
    return json({ ok: true, domain: dom });
  }

  if (d.action === "checkDomain") {
    if (!cfg.domain) return json({ error: "domain_required" }, 400);
    const sec = await getSecret("resend_api_key");
    if (sec.status !== "ok" || !sec.value) return json({ error: "key_missing" }, 409);

    const resp = await fetch("https://api.resend.com/domains", {
      method: "GET",
      headers: { Authorization: `Bearer ${sec.value}` },
    });
    if (!resp.ok) {
      if (resp.status === 401 || resp.status === 403) {
        const bodyText = (await resp.text().catch(() => "")).toLowerCase();
        if (bodyText.includes("restricted_api_key")) {
          await updateEmailConfig(row.id, { ...cfg, keyScope: "send_only" });
        }
        return json({ error: "restricted_key" }, 403);
      }
      return json({ error: "resend_error" }, 502);
    }

    const body = (await resp.json().catch(() => ({}))) as { data?: ResendDomainObj[] };
    const found = (body.data ?? []).find((x) => x.name.toLowerCase() === cfg.domain.toLowerCase());
    if (!found) {
      const nextCfg: EmailServiceConfig = { ...cfg, keyScope: "full", domainId: null, domainStatus: "not_started", domainRecords: [] };
      await updateEmailConfig(row.id, nextCfg);
      return json({ ok: true, found: false, domainStatus: "not_started", records: [] });
    }

    // Fetch full domain detail (includes DNS records)
    let detail: ResendDomainObj = found;
    const dResp = await fetch(`https://api.resend.com/domains/${encodeURIComponent(found.id)}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${sec.value}` },
    });
    if (dResp.ok) {
      detail = (await dResp.json().catch(() => found)) as ResendDomainObj;
    }

    const nextStatus = normalizeDomainStatus(detail.status);
    const records = normalizeDnsRecords(detail.records);
    const nextCfg: EmailServiceConfig = {
      ...cfg,
      keyScope: "full",
      domainId: detail.id,
      domainStatus: nextStatus,
      domainRecords: records,
    };
    await updateEmailConfig(row.id, nextCfg, nextStatus === "verified" ? { health: "ok" } : undefined);
    await writeAdminAudit(s.user.id, "resend_domain_checked", row.id, { domain: cfg.domain, status: nextStatus }, req);
    return json({ ok: true, found: true, domainId: detail.id, domainStatus: nextStatus, records });
  }

  if (d.action === "addDomain") {
    if (!cfg.domain) return json({ error: "domain_required" }, 400);
    if (d.confirm.trim().toLowerCase() !== cfg.domain.toLowerCase()) {
      return json({ error: "confirm_mismatch" }, 400);
    }
    const sec = await getSecret("resend_api_key");
    if (sec.status !== "ok" || !sec.value) return json({ error: "key_missing" }, 409);

    const resp = await fetch("https://api.resend.com/domains", {
      method: "POST",
      headers: { Authorization: `Bearer ${sec.value}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name: cfg.domain }),
    });
    if (!resp.ok) {
      return json({ error: resp.status === 403 ? "restricted_key" : "resend_error" }, resp.status === 403 ? 403 : 502);
    }

    const created = (await resp.json().catch(() => ({}))) as ResendDomainObj;
    const nextStatus = normalizeDomainStatus(created.status);
    const records = normalizeDnsRecords(created.records);
    const nextCfg: EmailServiceConfig = {
      ...cfg,
      domainId: created.id ?? null,
      domainStatus: nextStatus,
      domainRecords: records,
    };
    await updateEmailConfig(row.id, nextCfg);
    await writeAdminAudit(s.user.id, "resend_domain_added", row.id, { domain: cfg.domain, domainId: created.id }, req);
    return json({ ok: true, domainId: created.id, domainStatus: nextStatus, records });
  }

  if (d.action === "verifyDomain") {
    if (!cfg.domainId) return json({ error: "domain_not_added" }, 400);
    const sec = await getSecret("resend_api_key");
    if (sec.status !== "ok" || !sec.value) return json({ error: "key_missing" }, 409);

    const resp = await fetch(`https://api.resend.com/domains/${encodeURIComponent(cfg.domainId)}/verify`, {
      method: "POST",
      headers: { Authorization: `Bearer ${sec.value}` },
    });
    if (!resp.ok) return json({ error: "resend_error" }, 502);
    await writeAdminAudit(s.user.id, "resend_domain_verify_requested", row.id, { domain: cfg.domain }, req);

    // Refresh status
    const dResp = await fetch(`https://api.resend.com/domains/${encodeURIComponent(cfg.domainId)}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${sec.value}` },
    });
    let nextStatus: EmailServiceConfig["domainStatus"] = "pending";
    let records = cfg.domainRecords;
    if (dResp.ok) {
      const detail = (await dResp.json().catch(() => ({}))) as ResendDomainObj;
      nextStatus = normalizeDomainStatus(detail.status);
      if (detail.records) records = normalizeDnsRecords(detail.records);
    }
    await updateEmailConfig(row.id, { ...cfg, domainStatus: nextStatus, domainRecords: records });
    return json({ ok: true, domainStatus: nextStatus, records });
  }

  if (d.action === "setManualVerified") {
    const nextCfg: EmailServiceConfig = { ...cfg, domainManualVerified: d.verified };
    await updateEmailConfig(row.id, nextCfg, d.verified ? undefined : { enabled: false });
    await writeAdminAudit(s.user.id, "resend_domain_manual_verified", row.id, { domain: cfg.domain, verified: d.verified }, req);
    return json({ ok: true, verified: d.verified });
  }

  if (d.action === "saveSender") {
    if (!cfg.domain) return json({ error: "domain_required" }, 400);
    if (!localPartRegex.test(d.fromLocal)) return json({ error: "invalid_sender_local" }, 400);
    if (d.replyTo && !z.string().email().safeParse(d.replyTo).success) {
      return json({ error: "invalid_reply_to" }, 400);
    }
    const nextCfg: EmailServiceConfig = {
      ...cfg,
      fromName: d.fromName,
      fromLocal: d.fromLocal.toLowerCase(),
      replyTo: d.replyTo,
    };
    await updateEmailConfig(row.id, nextCfg);
    await writeAdminAudit(s.user.id, "resend_sender_saved", row.id, { from: `${d.fromName} <${d.fromLocal}@${cfg.domain}>` }, req);
    return json({ ok: true, from: `${d.fromName} <${d.fromLocal}@${cfg.domain}>` });
  }

  if (d.action === "sendTest") {
    if (!s.user.email) return json({ error: "owner_email_missing" }, 400);
    const res = await sendMail(
      {
        to: s.user.email,
        subject: "Violit — Email kiểm tra cấu hình Resend",
        text: `Cấu hình Resend trên Violit đang hoạt động!\nTừ: ${cfg.fromName} <${cfg.fromLocal}@${cfg.domain}>\nThời gian: ${new Date().toISOString()}`,
        html: `<p><strong>Cấu hình Resend trên Violit đang hoạt động!</strong></p><p>Từ: ${escapeHtml(cfg.fromName)} &lt;${escapeHtml(cfg.fromLocal)}@${escapeHtml(cfg.domain)}&gt;</p><p>Thời gian: ${escapeHtml(new Date().toISOString())}</p>`,
      },
      { template: "admin_test", skipSuppression: true, bypassEnabled: true },
    );
    if (res.sent && res.mode === "provider") {
      await updateEmailConfig(
        row.id,
        { ...cfg, lastTestOkAt: new Date().toISOString(), lastTestProviderId: res.providerId ?? null, lastError: null },
        { health: "ok" },
      );
      await writeAdminAudit(s.user.id, "resend_test_sent", row.id, { providerId: res.providerId ?? null }, req);
      return json({ ok: true, providerId: res.providerId ?? null, mode: res.mode });
    }
    return json({ error: res.errorCode ?? "test_failed", mode: res.mode }, 502);
  }

  if (d.action === "toggleEnabled") {
    if (d.enabled) {
      const keyInfo = await getSecret("resend_api_key");
      const step1 = keyInfo.status === "ok";
      const step2 = Boolean(cfg.domain) && (cfg.domainStatus === "verified" || cfg.domainManualVerified);
      const step3 = Boolean(cfg.fromName && cfg.fromLocal && cfg.domain);
      const step4 = Boolean(cfg.lastTestOkAt);
      if (!step1 || !step2 || !step3 || !step4) {
        return json({ error: "steps_incomplete", steps: { step1, step2, step3, step4 } }, 409);
      }
    }
    await updateEmailConfig(row.id, cfg, { enabled: d.enabled, health: d.enabled ? "ok" : row.health_status });
    await writeAdminAudit(s.user.id, d.enabled ? "resend_enabled" : "resend_disabled", row.id, {}, req);
    return json({ ok: true, enabled: d.enabled });
  }

  if (d.action === "saveWebhookSecret") {
    if (!getMasterKey()) return json({ error: "master_key_missing" }, 409);
    if (!/^whsec_[A-Za-z0-9_+/=-]{8,}$/.test(d.secret)) {
      return json({ error: "invalid_webhook_secret" }, 400);
    }
    const saved = await setSecret("resend_webhook_secret", d.secret, s.user.id);
    await writeAdminAudit(s.user.id, "resend_webhook_secret_saved", "resend_webhook_secret", { last4: saved.last4 }, req);
    return json({ ok: true, masked: `whsec_••••${saved.last4}` });
  }

  if (d.action === "deleteWebhookSecret") {
    await revokeSecret("resend_webhook_secret");
    await writeAdminAudit(s.user.id, "resend_webhook_secret_deleted", "resend_webhook_secret", {}, req);
    return json({ ok: true });
  }

  if (d.action === "removeSuppression") {
    await sql()`DELETE FROM email_suppressions WHERE email_hash = ${d.emailHash}`;
    await writeAdminAudit(s.user.id, "email_suppression_removed", d.emailHash.slice(0, 12), {}, req);
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
