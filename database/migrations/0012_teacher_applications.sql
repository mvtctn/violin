-- 0012_teacher_applications.sql: Strict teacher application & approval workflow (idempotent, no DROP)

-- 1. teacher_status & legacy grace period on profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS teacher_status text NOT NULL DEFAULT 'none';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS teacher_grace_until timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_teacher_status_check') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_teacher_status_check
      CHECK (teacher_status IN ('none', 'pending', 'approved', 'rejected', 'revoked', 'suspended'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS profiles_teacher_status_idx ON profiles (teacher_status) WHERE teacher_status <> 'none';

-- 2. Teacher applications (1 open draft/submitted/needs_info per user)
CREATE TABLE IF NOT EXISTS teacher_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(user_id),
  status text NOT NULL DEFAULT 'draft',
  form jsonb NOT NULL DEFAULT '{}'::jsonb,
  files_meta jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_legacy boolean NOT NULL DEFAULT false,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewer_id text REFERENCES profiles(user_id),
  decision_reason text,
  admin_notes text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_applications_status_check
    CHECK (status IN ('draft', 'submitted', 'needs_info', 'approved', 'rejected', 'withdrawn'))
);

CREATE UNIQUE INDEX IF NOT EXISTS teacher_applications_open_uq
  ON teacher_applications (user_id)
  WHERE status IN ('draft', 'submitted', 'needs_info');

CREATE INDEX IF NOT EXISTS teacher_applications_queue_idx
  ON teacher_applications (status, submitted_at ASC NULLS LAST);

-- 3. Teacher application evidence files (max 2MB each, magic-byte checked in server)
CREATE TABLE IF NOT EXISTS teacher_application_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES teacher_applications(id),
  kind text NOT NULL DEFAULT 'certificate',
  filename text NOT NULL DEFAULT 'file',
  mime text NOT NULL,
  size_bytes integer NOT NULL,
  data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT taf_size_check CHECK (size_bytes BETWEEN 1 AND 2097152),
  CONSTRAINT taf_kind_check CHECK (kind IN ('certificate', 'degree', 'affiliation', 'other')),
  CONSTRAINT taf_mime_check CHECK (mime IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp'))
);
CREATE INDEX IF NOT EXISTS taf_app_idx ON teacher_application_files (application_id);

-- 4. Migrate existing teacher_verifications rows idempotently (old table preserved)
INSERT INTO teacher_applications (user_id, status, form, files_meta, submitted_at, reviewed_at, reviewer_id, decision_reason, version, created_at, updated_at)
SELECT
  tv.user_id,
  CASE tv.status
    WHEN 'pending' THEN 'submitted'
    WHEN 'approved' THEN 'approved'
    WHEN 'rejected' THEN 'rejected'
    WHEN 'revoked' THEN 'withdrawn'
    ELSE 'submitted'
  END,
  jsonb_build_object(
    'experienceSummary', COALESCE(tv.evidence_text, ''),
    'videoUrl', COALESCE(tv.evidence_url, ''),
    'migratedFrom', 'teacher_verifications'
  ),
  COALESCE(tv.files_meta, '[]'::jsonb),
  tv.submitted_at,
  tv.reviewed_at,
  tv.reviewer_id,
  tv.note_to_teacher,
  1,
  tv.submitted_at,
  COALESCE(tv.reviewed_at, tv.submitted_at)
FROM teacher_verifications tv
WHERE NOT EXISTS (
  SELECT 1 FROM teacher_applications ta
  WHERE ta.user_id = tv.user_id AND ta.submitted_at = tv.submitted_at
)
ON CONFLICT DO NOTHING;

-- 5. Safe one-time idempotent data transition for existing accounts (never auto-approves!)
-- 5a. Existing verified teacher_profiles -> approved
UPDATE profiles p
SET teacher_status = 'approved', role = 'teacher'
FROM teacher_profiles tp
WHERE tp.user_id = p.user_id
  AND tp.verified = true
  AND p.teacher_status = 'none';

-- 5b. Legacy teachers WITH >= 1 active student -> pending + 14-day grace period + legacy submitted application
WITH legacy_active AS (
  SELECT DISTINCT p.user_id
  FROM profiles p
  JOIN classes c ON c.teacher_id = p.user_id
  JOIN class_members cm ON cm.class_id = c.id AND cm.role = 'student' AND cm.status = 'active'
  WHERE p.role = 'teacher' AND p.teacher_status = 'none'
)
UPDATE profiles p
SET teacher_status = 'pending',
    teacher_grace_until = COALESCE(p.teacher_grace_until, now() + interval '14 days')
FROM legacy_active la
WHERE p.user_id = la.user_id;

INSERT INTO teacher_applications (user_id, status, form, is_legacy, submitted_at)
SELECT
  p.user_id,
  'submitted',
  jsonb_build_object(
    'displayName', p.display_name,
    'headline', COALESCE(tp.headline, ''),
    'yearsTeaching', COALESCE(tp.experience_years, 0),
    'migratedLegacy', true
  ),
  true,
  now()
FROM profiles p
LEFT JOIN teacher_profiles tp ON tp.user_id = p.user_id
WHERE p.teacher_status = 'pending'
  AND p.teacher_grace_until IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM teacher_applications ta
    WHERE ta.user_id = p.user_id AND ta.status IN ('draft', 'submitted', 'needs_info')
  )
ON CONFLICT DO NOTHING;

-- 5c. Legacy teachers with NO active students -> revert to student / none
UPDATE profiles p
SET role = 'student', teacher_status = 'none'
WHERE p.role = 'teacher'
  AND p.teacher_status = 'none'
  AND NOT EXISTS (
    SELECT 1 FROM classes c
    JOIN class_members cm ON cm.class_id = c.id AND cm.role = 'student' AND cm.status = 'active'
    WHERE c.teacher_id = p.user_id
  );
