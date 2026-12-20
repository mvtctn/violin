-- Phase 1: AI feedback, daily usage limit, and Web Push subscriptions (idempotent)

CREATE TABLE IF NOT EXISTS recording_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recording_id uuid REFERENCES recordings(id),
  user_id text NOT NULL REFERENCES profiles(user_id),
  song_id text,
  lang text NOT NULL DEFAULT 'vi',
  pitch_score integer NOT NULL DEFAULT 0,
  rhythm_score integer NOT NULL DEFAULT 0,
  tone_score integer NOT NULL DEFAULT 0,
  summary_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  feedback_text text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recording_feedback_user_idx ON recording_feedback (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS recording_feedback_rec_idx ON recording_feedback (recording_id);

CREATE TABLE IF NOT EXISTS ai_usage (
  user_id text NOT NULL REFERENCES profiles(user_id),
  usage_date date NOT NULL DEFAULT CURRENT_DATE,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, usage_date)
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(user_id),
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  lang text NOT NULL DEFAULT 'vi',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions (user_id);
