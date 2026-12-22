import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "./db";
import { getSecret } from "./secrets-db";
import { writeAdminAudit } from "./admin-auth";
import { sendPushToUsers } from "./push";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
};

export type ResendDnsRecord = {
  record?: string;
  type: string;
  name: string;
  value: string;
  ttl?: string;
  status?: string;
  priority?: number;
};

export type EmailServiceConfig = {
  domain: string;
  domainId: string | null;
  domainStatus: "not_started" | "pending" | "verified" | "failed" | "unknown";
  domainRecords: ResendDnsRecord[];
  domainManualVerified: boolean;
  keyScope: "full" | "send_only" | "unknown";
  fromName: string;
  fromLocal: string;
  replyTo: string;
  lastTestOkAt: string | null;
  lastTestProviderId: string | null;
  lastError: string | null;
};

export const DEFAULT_EMAIL_CONFIG: EmailServiceConfig = {
  domain: "",
  domainId: null,
  domainStatus: "not_started",
  domainRecords: [],
  domainManualVerified: false,
  keyScope: "unknown",
  fromName: "Violit",
  fromLocal: "no-reply",
  replyTo: "",
  lastTestOkAt: null,
  lastTestProviderId: null,
  lastError: null,
};

export type ResolvedMailConfig = {
  providerId: string;
  apiKey: string;
  from: string;
  replyTo: string | null;
  domain: string;
  config: EmailServiceConfig;
};

const CACHE_TTL_MS = 60_000;
// Để ở globalThis vì Next đóng gói mỗi nhóm route riêng: biến trong module không xóa được từ route khác
const g = globalThis as unknown as { __violinMailCache?: { at: number; value: ResolvedMailConfig | null } | null };

/** Xoá cache ngay khi owner thay đổi key, domain, người gửi hoặc công tắc bật/tắt. */
export function invalidateMailConfigCache(): void {
  g.__violinMailCache = null;
}

export function hashEmail(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

export function hintEmail(email: string): string {
  const clean = email.trim().toLowerCase();
  const [local, domain] = clean.split("@");
  if (!domain) return "•••";
  return `${(local ?? "").slice(0, Math.min(2, local?.length ?? 0))}***@${domain}`;
}

export function parseEmailConfig(raw: Record<string, unknown> | string | null | undefined): EmailServiceConfig {
  let obj: Record<string, unknown> = {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) obj = parsed as Record<string, unknown>;
    } catch {
      obj = {};
    }
  } else if (raw && typeof raw === "object") {
    obj = raw;
  }
  const r = obj;
  const records = Array.isArray(r.domainRecords) ? (r.domainRecords as ResendDnsRecord[]) : [];
  const statusRaw = String(r.domainStatus ?? "not_started");
  const domainStatus = (
    ["not_started", "pending", "verified", "failed", "unknown"].includes(statusRaw)
      ? statusRaw
      : "not_started"
  ) as EmailServiceConfig["domainStatus"];
  const scopeRaw = String(r.keyScope ?? "unknown");
  const keyScope = (["full", "send_only", "unknown"].includes(scopeRaw) ? scopeRaw : "unknown") as EmailServiceConfig["keyScope"];

  return {
    domain: typeof r.domain === "string" ? r.domain.trim().toLowerCase() : "",
    domainId: typeof r.domainId === "string" && r.domainId ? r.domainId : null,
    domainStatus,
    domainRecords: records,
    domainManualVerified: Boolean(r.domainManualVerified),
    keyScope,
    fromName: typeof r.fromName === "string" && r.fromName.trim() ? r.fromName.trim() : "Violit",
    fromLocal: typeof r.fromLocal === "string" && r.fromLocal.trim() ? r.fromLocal.trim().toLowerCase() : "no-reply",
    replyTo: typeof r.replyTo === "string" ? r.replyTo.trim() : "",
    lastTestOkAt: typeof r.lastTestOkAt === "string" && r.lastTestOkAt ? r.lastTestOkAt : null,
    lastTestProviderId: typeof r.lastTestProviderId === "string" && r.lastTestProviderId ? r.lastTestProviderId : null,
    lastError: typeof r.lastError === "string" && r.lastError ? r.lastError : null,
  };
}

/**
 * Lấy cấu hình Resend từ DB (`secrets` + `service_providers`). KHÔNG đọc biến môi trường Resend/MAIL_*.
 * Cache 60s trong bộ nhớ; trả null nếu thiếu key, domain chưa verified hoặc công tắc đang tắt.
 */
export async function getMailConfig(opts?: { bypassEnabled?: boolean; bypassCache?: boolean }): Promise<ResolvedMailConfig | null> {
  const useCache = !opts?.bypassEnabled && !opts?.bypassCache;
  if (useCache && g.__violinMailCache && Date.now() - g.__violinMailCache.at < CACHE_TTL_MS) {
    return g.__violinMailCache.value;
  }

  try {
    const [row] = await sql()<{ id: string; enabled: boolean; config: Record<string, unknown> }[]>`
      SELECT id, enabled, config
      FROM service_providers
      WHERE kind = 'email' AND is_default = true
      ORDER BY (lower(name) = 'resend') DESC, updated_at DESC
      LIMIT 1`;
    if (!row) {
      if (useCache) g.__violinMailCache = { at: Date.now(), value: null };
      return null;
    }

    const cfg = parseEmailConfig(row.config);
    const domainReady = Boolean(cfg.domain) && (cfg.domainStatus === "verified" || cfg.domainManualVerified);
    const senderReady = Boolean(cfg.fromLocal && cfg.domain);

    if ((!opts?.bypassEnabled && !row.enabled) || !domainReady || !senderReady) {
      if (useCache) g.__violinMailCache = { at: Date.now(), value: null };
      return null;
    }

    const secret = await getSecret("resend_api_key");
    if (secret.status !== "ok" || !secret.value) {
      if (useCache) g.__violinMailCache = { at: Date.now(), value: null };
      return null;
    }

    const resolved: ResolvedMailConfig = {
      providerId: row.id,
      apiKey: secret.value,
      from: `${cfg.fromName} <${cfg.fromLocal}@${cfg.domain}>`,
      replyTo: cfg.replyTo || null,
      domain: cfg.domain,
      config: cfg,
    };
    if (useCache) g.__violinMailCache = { at: Date.now(), value: resolved };
    return resolved;
  } catch {
    if (useCache) g.__violinMailCache = { at: Date.now(), value: null };
    return null;
  }
}

export async function isMailerConfigured(): Promise<boolean> {
  return Boolean(await getMailConfig());
}

async function logEmail(entry: {
  to: string;
  template: string;
  subject: string;
  status: "queued" | "sent" | "delivered" | "bounced" | "complained" | "failed" | "suppressed";
  providerId?: string | null;
  errorCode?: string | null;
  errorDetail?: string | null;
}) {
  try {
    await sql()`
      INSERT INTO email_log (recipient_hash, recipient_hint, template, subject, status, provider_id, error_code, error_detail)
      VALUES (
        ${hashEmail(entry.to)},
        ${hintEmail(entry.to)},
        ${entry.template.slice(0, 60)},
        ${entry.subject.slice(0, 180)},
        ${entry.status},
        ${entry.providerId ?? null},
        ${entry.errorCode ?? null},
        ${entry.errorDetail ? entry.errorDetail.slice(0, 300) : null}
      )`;
  } catch {
    /* ignore log failures */
  }
}

async function disableEmailOnCriticalError(providerRowId: string, curConfig: EmailServiceConfig, code: string, detail: string) {
  try {
    const db = sql();
    const nextCfg: EmailServiceConfig = { ...curConfig, lastError: `${code}: ${detail}`.slice(0, 240) };
    await db`
      UPDATE service_providers
      SET enabled = false,
          health_status = 'error',
          config = ${JSON.stringify(nextCfg)}::text::jsonb,
          last_checked_at = now(),
          updated_at = now()
      WHERE id = ${providerRowId}`;
    invalidateMailConfigCache();

    // Ensure sentinel __system__ exists for audit FK
    await db`
      INSERT INTO profiles (user_id, display_name, role, onboarded, show_on_leaderboard, public_profile)
      VALUES ('__system__', 'System', 'student', true, false, false)
      ON CONFLICT (user_id) DO NOTHING`;
    await writeAdminAudit("__system__", "email_auto_disabled", providerRowId, { code, detail });

    // Notify owners via in-app/push (never email because email just broke!)
    const owners = await db<{ user_id: string }[]>`SELECT user_id FROM profiles WHERE admin_role = 'owner'`;
    if (owners.length > 0) {
      void sendPushToUsers(
        owners.map((o) => o.user_id),
        { title: "Email tự tắt do lỗi Resend", body: `${code}: vui lòng kiểm tra /admin/services/email`, url: "/admin/services/email" },
        { title: "Email auto-disabled", body: `${code}: check /admin/services/email`, url: "/admin/services/email" },
      );
    }
  } catch {
    /* never crash caller */
  }
}

export async function sendMail(
  msg: MailMessage,
  opts?: { template?: string; skipSuppression?: boolean; bypassEnabled?: boolean },
): Promise<{ sent: boolean; mode: "provider" | "console" | "disabled"; providerId?: string; errorCode?: string }> {
  const template = opts?.template ?? "generic";

  if (!opts?.skipSuppression) {
    try {
      const [sup] = await sql()<{ email_hash: string }[]>`
        SELECT email_hash FROM email_suppressions WHERE email_hash = ${hashEmail(msg.to)}`;
      if (sup) {
        await logEmail({ to: msg.to, template, subject: msg.subject, status: "suppressed", errorCode: "suppressed" });
        return { sent: false, mode: "disabled", errorCode: "suppressed" };
      }
    } catch {
      /* ignore */
    }
  }

  const cfg = await getMailConfig({ bypassEnabled: opts?.bypassEnabled });
  if (!cfg) {
    await logEmail({ to: msg.to, template, subject: msg.subject, status: "suppressed", errorCode: "not_configured" });
    if (process.env.NODE_ENV !== "production") {
      console.info("[DEV MAILER]", { to: hintEmail(msg.to), subject: msg.subject });
      return { sent: true, mode: "console" };
    }
    return { sent: false, mode: "disabled", errorCode: "not_configured" };
  }

  try {
    const payload: Record<string, unknown> = {
      from: cfg.from,
      to: [msg.to],
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    };
    if (cfg.replyTo) payload.reply_to = cfg.replyTo;
    if (msg.headers) payload.headers = msg.headers;

    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });

    if (resp.ok) {
      const body = (await resp.json().catch(() => ({}))) as { id?: string };
      const pid = typeof body.id === "string" ? body.id : undefined;
      await logEmail({ to: msg.to, template, subject: msg.subject, status: "sent", providerId: pid });
      return { sent: true, mode: "provider", providerId: pid };
    }

    const errBody = await resp.json().catch(() => ({})) as { message?: string; name?: string };
    const safeMsg = (errBody.message ?? `HTTP ${resp.status}`).slice(0, 180);

    // 403 còn dùng cho tên miền hoặc người nhận không được phép: chỉ tắt email khi đúng là khóa hỏng
    if (resp.status === 401 || (resp.status === 403 && errBody.name === "invalid_api_key")) {
      await disableEmailOnCriticalError(cfg.providerId, cfg.config, `HTTP_${resp.status}`, "API key rejected or revoked");
      await logEmail({ to: msg.to, template, subject: msg.subject, status: "failed", errorCode: `http_${resp.status}`, errorDetail: "key_rejected" });
      return { sent: false, mode: "provider", errorCode: `http_${resp.status}` };
    }

    // 422 thường chỉ là một địa chỉ nhận sai: không được vì thế mà tắt email của cả hệ thống
    if (resp.status === 422 && errBody.name === "invalid_from_address") {
      await disableEmailOnCriticalError(cfg.providerId, cfg.config, "HTTP_422", safeMsg);
      await logEmail({ to: msg.to, template, subject: msg.subject, status: "failed", errorCode: "http_422", errorDetail: safeMsg });
      return { sent: false, mode: "provider", errorCode: "http_422" };
    }

    await logEmail({ to: msg.to, template, subject: msg.subject, status: "failed", errorCode: `http_${resp.status}`, errorDetail: safeMsg });
    return { sent: false, mode: "provider", errorCode: `http_${resp.status}` };
  } catch {
    await logEmail({ to: msg.to, template, subject: msg.subject, status: "failed", errorCode: "network_error" });
    return { sent: false, mode: "provider", errorCode: "network_error" };
  }
}

/** Xác minh chữ ký Svix từ Resend webhook bằng HMAC-SHA256 + timingSafeEqual. */
export function verifySvixSignature(
  rawBody: string,
  headers: Headers,
  signingSecret: string,
  toleranceSec = 300,
): { ok: boolean; svixId: string | null } {
  const svixId = headers.get("svix-id");
  const svixTimestamp = headers.get("svix-timestamp");
  const svixSig = headers.get("svix-signature");
  if (!svixId || !svixTimestamp || !svixSig) return { ok: false, svixId: null };

  const ts = Number(svixTimestamp);
  if (!Number.isFinite(ts) || Math.abs(Math.floor(Date.now() / 1000) - ts) > toleranceSec) {
    return { ok: false, svixId };
  }

  const secretPart = signingSecret.startsWith("whsec_") ? signingSecret.slice(6) : signingSecret;
  const keyBytes = Buffer.from(secretPart, "base64");
  const signedPayload = `${svixId}.${svixTimestamp}.${rawBody}`;
  const expected = createHmac("sha256", keyBytes).update(signedPayload).digest("base64");
  const expectedBuf = Buffer.from(expected, "utf8");

  const candidates = svixSig.split(" ").map((part) => part.split(",")[1] ?? "").filter(Boolean);
  for (const cand of candidates) {
    const candBuf = Buffer.from(cand, "utf8");
    if (candBuf.length === expectedBuf.length && timingSafeEqual(candBuf, expectedBuf)) {
      return { ok: true, svixId };
    }
  }
  return { ok: false, svixId };
}
