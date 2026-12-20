-- Phase 2: Adaptive skill stats (SM-2) and private user MusicXML scores (idempotent)

CREATE TABLE IF NOT EXISTS skill_stats (
  user_id text NOT NULL REFERENCES profiles(user_id),
  skill_key text NOT NULL,
  accuracy real NOT NULL DEFAULT 0,
  attempts integer NOT NULL DEFAULT 0,
  ease_factor real NOT NULL DEFAULT 2.5,
  interval_days integer NOT NULL DEFAULT 1,
  next_review_date date NOT NULL DEFAULT CURRENT_DATE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, skill_key)
);
CREATE INDEX IF NOT EXISTS skill_stats_review_idx ON skill_stats (user_id, next_review_date);

CREATE TABLE IF NOT EXISTS user_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(user_id),
  title text NOT NULL,
  xml_data text NOT NULL,
  size_bytes integer NOT NULL,
  rights_confirmed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_scores_size_check CHECK (size_bytes BETWEEN 1 AND 1048576),
  CONSTRAINT user_scores_title_check CHECK (char_length(title) <= 120)
);
CREATE INDEX IF NOT EXISTS user_scores_user_idx ON user_scores (user_id, created_at DESC);
