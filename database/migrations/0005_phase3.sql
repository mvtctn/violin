-- Phase 3: Classes, remote ensemble, certificates, and virtual recitals (idempotent)

CREATE TABLE IF NOT EXISTS classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  invite_code text NOT NULL UNIQUE,
  teacher_id text NOT NULL REFERENCES profiles(user_id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS class_members (
  class_id uuid NOT NULL REFERENCES classes(id),
  user_id text NOT NULL REFERENCES profiles(user_id),
  role text NOT NULL DEFAULT 'student',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (class_id, user_id),
  CONSTRAINT class_members_role_check CHECK (role IN ('teacher', 'student'))
);

CREATE TABLE IF NOT EXISTS assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES classes(id),
  title text NOT NULL,
  song_id text,
  lesson_id text,
  target_bpm integer,
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assignments_class_idx ON assignments (class_id, created_at DESC);

CREATE TABLE IF NOT EXISTS submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES assignments(id),
  user_id text NOT NULL REFERENCES profiles(user_id),
  recording_id uuid REFERENCES recordings(id),
  grade integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS submissions_assign_idx ON submissions (assignment_id);

CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES submissions(id),
  author_id text NOT NULL REFERENCES profiles(user_id),
  at_sec integer,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ensemble_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id text NOT NULL,
  title text NOT NULL,
  owner_id text NOT NULL REFERENCES profiles(user_id),
  invite_code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ensemble_tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES ensemble_projects(id),
  user_id text NOT NULL REFERENCES profiles(user_id),
  part text NOT NULL,
  recording_id uuid REFERENCES recordings(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ensemble_tracks_part_check CHECK (part IN ('violin1', 'violin2', 'viola', 'cello'))
);

CREATE TABLE IF NOT EXISTS certificates (
  code text PRIMARY KEY,
  user_id text NOT NULL REFERENCES profiles(user_id),
  level_id text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, level_id)
);

CREATE TABLE IF NOT EXISTS recitals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(user_id),
  recording_id uuid REFERENCES recordings(id),
  title text NOT NULL,
  share_code text NOT NULL UNIQUE,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
