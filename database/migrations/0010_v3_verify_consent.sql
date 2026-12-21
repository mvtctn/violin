-- 0010_v3_verify_consent.sql: Teacher verification, admin audit, and parental consent for under-16 learners (idempotent)

-- 1. Admin flag & guardian consent status on profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS guardian_status text NOT NULL DEFAULT 'none';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_guardian_status_check') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_guardian_status_check
      CHECK (guardian_status IN ('none', 'pending', 'granted', 'denied', 'revoked'));
  END IF;
END $$;

-- 2. Teacher verification requests
CREATE TABLE IF NOT EXISTS teacher_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(user_id),
  status text NOT NULL DEFAULT 'pending',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewer_id text REFERENCES profiles(user_id),
  note_to_teacher text,
  evidence_text text NOT NULL,
  evidence_url text,
  files_meta jsonb NOT NULL DEFAULT '[]'::jsonb,
  files_data jsonb NOT NULL DEFAULT '[]'::jsonb,
  CONSTRAINT teacher_verifications_status_check CHECK (status IN ('pending', 'approved', 'rejected', 'revoked')),
  CONSTRAINT teacher_verifications_text_check CHECK (char_length(evidence_text) <= 1000)
);
CREATE INDEX IF NOT EXISTS teacher_verifications_user_idx ON teacher_verifications (user_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS teacher_verifications_status_idx ON teacher_verifications (status, submitted_at ASC);

-- 3. Admin audit log
CREATE TABLE IF NOT EXISTS admin_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id text NOT NULL REFERENCES profiles(user_id),
  action text NOT NULL,
  target_id text,
  meta jsonb,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_audit_at_idx ON admin_audit (at DESC);

-- 4. Parental consents (under-16 learners)
CREATE TABLE IF NOT EXISTS parental_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_user_id text NOT NULL REFERENCES profiles(user_id),
  guardian_email_hash text NOT NULL,
  guardian_email_hint text NOT NULL,
  guardian_name text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  manage_token_hash text UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  consent_text_version text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  expires_at timestamptz NOT NULL,
  ip_hash text,
  CONSTRAINT parental_consents_status_check CHECK (status IN ('pending', 'granted', 'denied', 'revoked', 'expired'))
);
CREATE INDEX IF NOT EXISTS parental_consents_child_idx ON parental_consents (child_user_id, requested_at DESC);
