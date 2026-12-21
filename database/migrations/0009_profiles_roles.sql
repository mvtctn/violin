-- 0009_profiles_roles.sql: User profiles, student/teacher roles, teacher console, attendance & audit (idempotent)

-- 1. Extend profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'student';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS onboarded boolean NOT NULL DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar_data text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS skill_level text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS goals text[] NOT NULL DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS instrument_size text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS practice_reminder boolean NOT NULL DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS locale text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Asia/Ho_Chi_Minh';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_minor boolean NOT NULL DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS public_profile boolean NOT NULL DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS handle text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS show_certificates boolean NOT NULL DEFAULT false;

-- Safe CHECK constraints added idempotently
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_role_check') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('student', 'teacher'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_avatar_len_check') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_avatar_len_check CHECK (avatar_data IS NULL OR octet_length(avatar_data) <= 61440);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_bio_len_check') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_bio_len_check CHECK (bio IS NULL OR char_length(bio) <= 280);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_city_len_check') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_city_len_check CHECK (city IS NULL OR char_length(city) <= 60);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_skill_check') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_skill_check CHECK (skill_level IS NULL OR skill_level IN ('new', 'beginner', 'intermediate', 'advanced'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_size_check') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_size_check CHECK (instrument_size IS NULL OR instrument_size IN ('4/4', '3/4', '1/2', '1/4', 'unknown'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_handle_uq ON profiles (lower(handle)) WHERE handle IS NOT NULL;

-- 2. Teacher profiles
CREATE TABLE IF NOT EXISTS teacher_profiles (
  user_id text PRIMARY KEY REFERENCES profiles(user_id),
  headline text,
  experience_years integer,
  teaching_levels text[] NOT NULL DEFAULT '{}',
  languages text[] NOT NULL DEFAULT '{}',
  contact_note text,
  verified boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Extend classes
ALTER TABLE classes ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS level_id text;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS cover_color text NOT NULL DEFAULT '#2A1B37';
ALTER TABLE classes ADD COLUMN IF NOT EXISTS max_students integer NOT NULL DEFAULT 40;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS join_mode text NOT NULL DEFAULT 'open';
ALTER TABLE classes ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS schedule_note text;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS co_teacher_code text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'classes_join_mode_check') THEN
    ALTER TABLE classes ADD CONSTRAINT classes_join_mode_check CHECK (join_mode IN ('open', 'approval', 'closed'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS classes_co_teacher_code_uq ON classes (upper(co_teacher_code)) WHERE co_teacher_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS classes_teacher_idx ON classes (teacher_id);

-- 4. Extend class_members (keep old CHECK intact; use member_role for co_teacher)
ALTER TABLE class_members ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';
ALTER TABLE class_members ADD COLUMN IF NOT EXISTS nickname text;
ALTER TABLE class_members ADD COLUMN IF NOT EXISTS member_role text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'class_members_status_check') THEN
    ALTER TABLE class_members ADD CONSTRAINT class_members_status_check CHECK (status IN ('pending', 'active', 'removed', 'left'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'class_members_member_role_check') THEN
    ALTER TABLE class_members ADD CONSTRAINT class_members_member_role_check CHECK (member_role IS NULL OR member_role IN ('teacher', 'co_teacher', 'student'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS class_members_user_idx ON class_members (user_id, status);
CREATE INDEX IF NOT EXISTS class_members_class_idx ON class_members (class_id, status);

-- 5. Extend assignments & submissions for teacher console & rubric grading
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS instructions text;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 3;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS target_user_ids text[];

ALTER TABLE submissions ADD COLUMN IF NOT EXISTS rubric_pitch integer;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS rubric_rhythm integer;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS rubric_tone integer;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS rubric_posture integer;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS feedback_note text;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS graded_at timestamptz;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS attempt_count integer NOT NULL DEFAULT 1;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS anonymous_label text;

-- 6. Class announcements
CREATE TABLE IF NOT EXISTS class_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES classes(id),
  author_id text NOT NULL REFERENCES profiles(user_id),
  body text NOT NULL,
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS class_announcements_class_idx ON class_announcements (class_id, pinned DESC, created_at DESC);

-- 7. Class events & attendance
CREATE TABLE IF NOT EXISTS class_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES classes(id),
  starts_at timestamptz NOT NULL,
  duration_min integer NOT NULL DEFAULT 60,
  title text NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS class_events_class_idx ON class_events (class_id, starts_at ASC);

CREATE TABLE IF NOT EXISTS class_attendance (
  event_id uuid NOT NULL REFERENCES class_events(id),
  user_id text NOT NULL REFERENCES profiles(user_id),
  status text NOT NULL DEFAULT 'present',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, user_id),
  CONSTRAINT class_attendance_status_check CHECK (status IN ('present', 'absent', 'late', 'excused'))
);
CREATE INDEX IF NOT EXISTS class_attendance_user_idx ON class_attendance (user_id);

-- 8. Class audit log
CREATE TABLE IF NOT EXISTS class_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES classes(id),
  actor_id text NOT NULL REFERENCES profiles(user_id),
  action text NOT NULL,
  target_id text,
  meta jsonb,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS class_audit_class_idx ON class_audit (class_id, at DESC);

-- 9. Lightweight rate-limit log for join / create class actions
CREATE TABLE IF NOT EXISTS action_rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(user_id),
  action text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS action_rate_limits_lookup_idx ON action_rate_limits (user_id, action, at DESC);
