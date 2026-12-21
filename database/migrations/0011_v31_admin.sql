-- 0011_v31_admin.sql: Full Admin Console (RBAC, settings, flags, secrets, plans, coupons, reports, banners, broadcasts) — idempotent

-- 1. Extend profiles with granular admin_role & suspension fields
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS admin_role text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS suspended_at timestamptz;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS suspended_reason text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_admin_role_check') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_admin_role_check
      CHECK (admin_role IS NULL OR admin_role IN ('owner', 'admin', 'support', 'finance'));
  END IF;
END $$;

-- Sync existing is_admin rows safely without granting anyone new access
UPDATE profiles SET admin_role = 'owner' WHERE is_admin = true AND admin_role IS NULL;

CREATE INDEX IF NOT EXISTS profiles_admin_role_idx ON profiles (admin_role) WHERE admin_role IS NOT NULL;
CREATE INDEX IF NOT EXISTS profiles_suspended_idx ON profiles (suspended_at) WHERE suspended_at IS NOT NULL;

-- 2. App settings (feature flags, limits, maintenance mode, PREMIUM_ENFORCED)
CREATE TABLE IF NOT EXISTS app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by text REFERENCES profiles(user_id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Service providers (non-secret config only; secret_ref points to secrets.name)
CREATE TABLE IF NOT EXISTS service_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  name text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  is_default boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  secret_ref text,
  health_status text NOT NULL DEFAULT 'unknown',
  last_checked_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT service_providers_kind_check CHECK (kind IN ('ai', 'email', 'push', 'payment', 'storage', 'analytics')),
  CONSTRAINT service_providers_health_check CHECK (health_status IN ('unknown', 'ok', 'error', 'unconfigured'))
);
CREATE UNIQUE INDEX IF NOT EXISTS service_providers_kind_name_uq ON service_providers (kind, lower(name));

-- 4. Encrypted secrets vault (AES-256-GCM; ciphertext never returned to client)
CREATE TABLE IF NOT EXISTS secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  ciphertext bytea NOT NULL,
  iv bytea NOT NULL,
  tag bytea NOT NULL,
  last4 text NOT NULL,
  created_by text REFERENCES profiles(user_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  rotated_at timestamptz,
  revoked_at timestamptz
);

-- 5. Plans & price history
CREATE TABLE IF NOT EXISTS plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name_vi text NOT NULL,
  name_en text NOT NULL,
  desc_vi text NOT NULL DEFAULT '',
  desc_en text NOT NULL DEFAULT '',
  price_vnd integer NOT NULL DEFAULT 0,
  price_usd_cents integer NOT NULL DEFAULT 0,
  interval text NOT NULL DEFAULT 'month',
  trial_days integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  features text[] NOT NULL DEFAULT '{}',
  limits jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT plans_interval_check CHECK (interval IN ('month', 'year', 'lifetime')),
  CONSTRAINT plans_price_vnd_check CHECK (price_vnd >= 0),
  CONSTRAINT plans_price_usd_check CHECK (price_usd_cents >= 0)
);

CREATE TABLE IF NOT EXISTS plan_price_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES plans(id),
  old_price_vnd integer NOT NULL,
  new_price_vnd integer NOT NULL,
  old_price_usd_cents integer NOT NULL,
  new_price_usd_cents integer NOT NULL,
  reason text NOT NULL,
  changed_by text REFERENCES profiles(user_id),
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS plan_price_history_plan_idx ON plan_price_history (plan_id, changed_at DESC);

-- 6. Coupons
CREATE TABLE IF NOT EXISTS coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  percent_off integer,
  amount_off_vnd integer,
  max_redemptions integer,
  redeemed_count integer NOT NULL DEFAULT 0,
  valid_from timestamptz,
  valid_to timestamptz,
  plan_codes text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true,
  created_by text REFERENCES profiles(user_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coupons_discount_check CHECK (
    (percent_off IS NULL OR (percent_off BETWEEN 1 AND 100)) AND
    (amount_off_vnd IS NULL OR amount_off_vnd > 0)
  )
);

-- 7. Content reports
CREATE TABLE IF NOT EXISTS content_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id text REFERENCES profiles(user_id),
  target_type text NOT NULL,
  target_id text NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  resolution text,
  handled_by text REFERENCES profiles(user_id),
  handled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_reports_type_check CHECK (target_type IN ('recital', 'comment', 'profile', 'class')),
  CONSTRAINT content_reports_status_check CHECK (status IN ('open', 'dismissed', 'hidden', 'suspended'))
);
CREATE INDEX IF NOT EXISTS content_reports_status_idx ON content_reports (status, created_at DESC);

-- 8. Site-wide banners
CREATE TABLE IF NOT EXISTS site_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  text_vi text NOT NULL,
  text_en text NOT NULL,
  level text NOT NULL DEFAULT 'info',
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_by text REFERENCES profiles(user_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT site_banners_level_check CHECK (level IN ('info', 'warn'))
);

-- 9. Broadcasts
CREATE TABLE IF NOT EXISTS broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL,
  audience jsonb NOT NULL DEFAULT '{}'::jsonb,
  title_vi text NOT NULL,
  title_en text NOT NULL,
  body_vi text NOT NULL,
  body_en text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  sent_count integer NOT NULL DEFAULT 0,
  created_by text REFERENCES profiles(user_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  CONSTRAINT broadcasts_channel_check CHECK (channel IN ('push', 'inapp', 'email')),
  CONSTRAINT broadcasts_status_check CHECK (status IN ('draft', 'sending', 'sent', 'failed'))
);

-- Seed default plans idempotently (does NOT override existing edits)
INSERT INTO plans (code, name_vi, name_en, desc_vi, desc_en, price_vnd, price_usd_cents, interval, trial_days, active, sort_order, features, limits)
VALUES
  ('free', 'Miễn phí', 'Free', 'Học 3 cấp đầu, Tuner, Hòa tấu cơ bản', 'First 3 levels, Tuner, basic Ensemble', 0, 0, 'month', 0, true, 1,
    ARRAY['tuner', 'ensemble', 'leaderboard'], '{"aiPerDay": 2}'::jsonb),
  ('premium', 'Premium', 'Premium', 'Trọn bộ 8 cấp, AI nhận xét, Camera tư thế, Lớp học, Chứng chỉ', 'All 8 levels, AI feedback, Posture Coach, Classes, Certificates', 99000, 499, 'month', 7, true, 2,
    ARRAY['ai_feedback', 'posture_coach', 'remote_ensemble', 'virtual_recitals', 'classes', 'certificates'], '{"aiPerDay": 20}'::jsonb)
ON CONFLICT (code) DO NOTHING;

-- Seed default service provider entries (disabled / payment unconnected)
INSERT INTO service_providers (kind, name, enabled, is_default, config, secret_ref, health_status)
VALUES
  ('ai', 'Anthropic Claude', false, true, '{"model": "claude-sonnet-5-5", "maxTokens": 600, "dailyPerUser": 10, "monthlyBudgetUsd": 25}'::jsonb, 'ANTHROPIC_API_KEY', 'unconfigured'),
  ('email', 'Transactional Email', false, true, '{"provider": "resend", "from": ""}'::jsonb, 'MAIL_API_KEY', 'unconfigured'),
  ('push', 'Web Push (VAPID)', false, true, '{"subject": ""}'::jsonb, 'VAPID_PRIVATE_KEY', 'unconfigured'),
  ('payment', 'Payment Gateway (Chưa kết nối)', false, false, '{}'::jsonb, NULL, 'unconfigured')
ON CONFLICT DO NOTHING;
