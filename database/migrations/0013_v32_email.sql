-- 0013_v32_email.sql: Resend email via admin (email_log, suppressions, webhook events) — idempotent, no DROP

-- 1. Email delivery log (no raw email stored — SHA-256 hash + masked hint only)
CREATE TABLE IF NOT EXISTS email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_hash text NOT NULL,
  recipient_hint text NOT NULL,
  template text NOT NULL DEFAULT 'generic',
  subject text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'queued',
  provider_id text,
  error_code text,
  error_detail text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_log_status_check
    CHECK (status IN ('queued', 'sent', 'delivered', 'bounced', 'complained', 'failed', 'suppressed'))
);
CREATE INDEX IF NOT EXISTS email_log_created_idx ON email_log (created_at DESC);
CREATE INDEX IF NOT EXISTS email_log_status_idx ON email_log (status, created_at DESC);
CREATE INDEX IF NOT EXISTS email_log_provider_idx ON email_log (provider_id) WHERE provider_id IS NOT NULL;

-- 2. Email suppression list (bounce / complaint / unsubscribe / manual)
CREATE TABLE IF NOT EXISTS email_suppressions (
  email_hash text PRIMARY KEY,
  email_hint text NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_suppressions_reason_check
    CHECK (reason IN ('bounce', 'complaint', 'unsubscribe', 'manual'))
);
CREATE INDEX IF NOT EXISTS email_suppressions_created_idx ON email_suppressions (created_at DESC);

-- 3. Resend webhook events log (idempotency by svix_id + 24h stats)
CREATE TABLE IF NOT EXISTS email_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  svix_id text NOT NULL UNIQUE,
  event_type text NOT NULL,
  provider_email_id text,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_webhook_events_received_idx ON email_webhook_events (received_at DESC);

-- 4. Align default email provider row to Resend secret_ref idempotently (does not overwrite enabled/config)
UPDATE service_providers
SET name = 'Resend',
    secret_ref = 'resend_api_key',
    updated_at = now()
WHERE kind = 'email'
  AND is_default = true
  AND (secret_ref IS NULL OR secret_ref = 'MAIL_API_KEY')
  AND NOT EXISTS (
    SELECT 1 FROM service_providers sp2
    WHERE sp2.kind = 'email' AND lower(sp2.name) = 'resend'
  );
