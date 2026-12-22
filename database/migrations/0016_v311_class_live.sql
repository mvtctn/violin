-- 0016_v311_class_live.sql: Live Interactive Classroom (WebRTC audio + hand-raise + modes + voice feedback)

CREATE TABLE IF NOT EXISTS class_live_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  host_id text NOT NULL REFERENCES profiles(user_id),
  title text NOT NULL DEFAULT 'Buổi học trực tiếp',
  status text NOT NULL DEFAULT 'open',
  tempo_bpm integer NOT NULL DEFAULT 88,
  allow_student_practice boolean NOT NULL DEFAULT true,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CONSTRAINT cls_live_status_check CHECK (status IN ('open', 'ended'))
);
CREATE INDEX IF NOT EXISTS cls_live_class_idx ON class_live_sessions (class_id, status, started_at DESC);

CREATE TABLE IF NOT EXISTS class_live_participants (
  session_id uuid NOT NULL REFERENCES class_live_sessions(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES profiles(user_id),
  role text NOT NULL DEFAULT 'student',
  mode text NOT NULL DEFAULT 'listen',
  hand_raised boolean NOT NULL DEFAULT false,
  mic_allowed boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, user_id),
  CONSTRAINT clp_role_check CHECK (role IN ('teacher', 'student')),
  CONSTRAINT clp_mode_check CHECK (mode IN ('listen', 'practice', 'live'))
);
CREATE INDEX IF NOT EXISTS clp_seen_idx ON class_live_participants (session_id, last_seen_at DESC);

CREATE TABLE IF NOT EXISTS class_live_signals (
  id bigserial PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES class_live_sessions(id) ON DELETE CASCADE,
  from_user_id text NOT NULL REFERENCES profiles(user_id),
  to_user_id text,
  kind text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clsig_kind_check CHECK (kind IN ('offer', 'answer', 'ice', 'chat', 'feedback'))
);
CREATE INDEX IF NOT EXISTS clsig_session_idx ON class_live_signals (session_id, id);
