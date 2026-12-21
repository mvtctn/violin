import { json } from "@/lib/api";
import { sql } from "@/lib/db";
import { getSecret } from "@/lib/secrets-db";
import { hashEmail, hintEmail, verifySvixSignature } from "@/lib/mailer";

export const dynamic = "force-dynamic";

type ResendWebhookEvent = {
  type?: string;
  data?: {
    email_id?: string;
    to?: string[];
  };
};

export async function POST(req: Request) {
  const secretInfo = await getSecret("resend_webhook_secret");
  if (secretInfo.status !== "ok" || !secretInfo.value) {
    return json({ error: "not_found" }, 404);
  }

  const rawBody = await req.text();
  const check = verifySvixSignature(rawBody, req.headers, secretInfo.value);
  if (!check.ok || !check.svixId) {
    return json({ error: "invalid_signature" }, 401);
  }

  let evt: ResendWebhookEvent;
  try {
    evt = JSON.parse(rawBody) as ResendWebhookEvent;
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const eventType = evt.type ?? "";
  const emailId = evt.data?.email_id ?? null;
  const db = sql();

  // Deduplicate by svix_id
  const inserted = await db<{ id: string }[]>`
    INSERT INTO email_webhook_events (svix_id, event_type, provider_email_id)
    VALUES (${check.svixId}, ${eventType.slice(0, 64)}, ${emailId})
    ON CONFLICT (svix_id) DO NOTHING
    RETURNING id`;
  if (inserted.length === 0) {
    return json({ ok: true, duplicate: true });
  }

  const statusMap: Record<string, "sent" | "delivered" | "bounced" | "complained"> = {
    "email.sent": "sent",
    "email.delivered": "delivered",
    "email.bounced": "bounced",
    "email.complained": "complained",
  };
  const nextStatus = statusMap[eventType];
  if (nextStatus && emailId) {
    await db`
      UPDATE email_log
      SET status = ${nextStatus}, updated_at = now()
      WHERE provider_id = ${emailId}`;
  }

  if (nextStatus === "bounced" || nextStatus === "complained") {
    const reason = nextStatus === "bounced" ? "bounce" : "complaint";
    const recipients = Array.isArray(evt.data?.to) ? evt.data!.to! : [];
    for (const addr of recipients) {
      if (typeof addr === "string" && addr.includes("@")) {
        await db`
          INSERT INTO email_suppressions (email_hash, email_hint, reason)
          VALUES (${hashEmail(addr)}, ${hintEmail(addr)}, ${reason})
          ON CONFLICT (email_hash) DO NOTHING`;
      }
    }
    if (recipients.length === 0 && emailId) {
      const [logRow] = await db<{ recipient_hash: string; recipient_hint: string }[]>`
        SELECT recipient_hash, recipient_hint FROM email_log WHERE provider_id = ${emailId} LIMIT 1`;
      if (logRow) {
        await db`
          INSERT INTO email_suppressions (email_hash, email_hint, reason)
          VALUES (${logRow.recipient_hash}, ${logRow.recipient_hint}, ${reason})
          ON CONFLICT (email_hash) DO NOTHING`;
      }
    }
  }

  return json({ ok: true });
}
