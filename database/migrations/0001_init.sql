-- Violin Academy: dữ liệu học viên. Mọi bảng gắn user_id (sub của VibeAuth JWT).
-- Idempotent: chạy lại mỗi lần deploy.

CREATE TABLE IF NOT EXISTS profiles (
  user_id text PRIMARY KEY,
  email text,
  display_name text NOT NULL DEFAULT '',
  xp integer NOT NULL DEFAULT 0,
  streak integer NOT NULL DEFAULT 0,
  best_streak integer NOT NULL DEFAULT 0,
  last_practice_date date,
  daily_goal_min integer NOT NULL DEFAULT 15,
  total_minutes integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_goal_check CHECK (daily_goal_min BETWEEN 5 AND 180),
  CONSTRAINT profiles_name_check CHECK (char_length(display_name) <= 60)
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id text NOT NULL REFERENCES profiles(user_id),
  lesson_id text NOT NULL,
  status text NOT NULL DEFAULT 'completed',
  best_score integer NOT NULL DEFAULT 0,
  attempts integer NOT NULL DEFAULT 0,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id),
  CONSTRAINT lesson_progress_status_check CHECK (status IN ('in_progress', 'completed'))
);

CREATE TABLE IF NOT EXISTS test_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(user_id),
  level_id text NOT NULL,
  score integer NOT NULL,
  total integer NOT NULL,
  passed boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS test_attempts_user_idx ON test_attempts (user_id, level_id, created_at DESC);

CREATE TABLE IF NOT EXISTS practice_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(user_id),
  practice_date date NOT NULL DEFAULT CURRENT_DATE,
  minutes integer NOT NULL,
  kind text NOT NULL DEFAULT 'free',
  ref_id text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT practice_minutes_check CHECK (minutes BETWEEN 1 AND 240),
  CONSTRAINT practice_kind_check CHECK (kind IN ('free', 'lesson', 'test', 'tuner', 'metronome')),
  CONSTRAINT practice_note_check CHECK (note IS NULL OR char_length(note) <= 300)
);
CREATE INDEX IF NOT EXISTS practice_sessions_user_idx ON practice_sessions (user_id, practice_date DESC);

CREATE TABLE IF NOT EXISTS schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(user_id),
  weekday smallint NOT NULL,
  time_of_day text NOT NULL,
  minutes integer NOT NULL DEFAULT 15,
  focus text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT schedules_weekday_check CHECK (weekday BETWEEN 0 AND 6),
  CONSTRAINT schedules_time_check CHECK (time_of_day ~ '^[0-2][0-9]:[0-5][0-9]$'),
  CONSTRAINT schedules_minutes_check CHECK (minutes BETWEEN 5 AND 180),
  CONSTRAINT schedules_focus_check CHECK (char_length(focus) <= 80)
);
CREATE INDEX IF NOT EXISTS schedules_user_idx ON schedules (user_id, weekday);

CREATE TABLE IF NOT EXISTS achievements (
  user_id text NOT NULL REFERENCES profiles(user_id),
  badge_id text NOT NULL,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE IF NOT EXISTS recordings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(user_id),
  lesson_id text,
  title text NOT NULL DEFAULT '',
  mime text NOT NULL,
  duration_ms integer NOT NULL DEFAULT 0,
  size_bytes integer NOT NULL,
  data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recordings_size_check CHECK (size_bytes BETWEEN 1 AND 4000000),
  CONSTRAINT recordings_title_check CHECK (char_length(title) <= 80)
);
CREATE INDEX IF NOT EXISTS recordings_user_idx ON recordings (user_id, created_at DESC);
