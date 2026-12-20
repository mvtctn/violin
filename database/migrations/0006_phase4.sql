-- Phase 4: Premium entitlements framework (PREMIUM_ENFORCED defaults to false, idempotent)

CREATE TABLE IF NOT EXISTS entitlements (
  user_id text PRIMARY KEY REFERENCES profiles(user_id),
  plan text NOT NULL DEFAULT 'free',
  expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entitlements_plan_check CHECK (plan IN ('free', 'premium'))
);
