-- 0015_v35_ensemble_studio.sql: Multi-track online studio foundation (idempotent, no DROP)

-- 1. Extend ensemble_projects safely
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS tempo_bpm integer NOT NULL DEFAULT 96;
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS key_shift smallint NOT NULL DEFAULT 0;
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS time_sig text NOT NULL DEFAULT '4/4';
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS sample_rate integer NOT NULL DEFAULT 48000;
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS mix jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS mix_version integer NOT NULL DEFAULT 1;
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open';
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'members';
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS allow_minors boolean NOT NULL DEFAULT false;
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS class_id uuid REFERENCES classes(id);
ALTER TABLE ensemble_projects ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ep_status_check') THEN
    ALTER TABLE ensemble_projects ADD CONSTRAINT ep_status_check CHECK (status IN ('open', 'locked', 'archived'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ep_visibility_check') THEN
    ALTER TABLE ensemble_projects ADD CONSTRAINT ep_visibility_check CHECK (visibility IN ('private', 'members', 'link'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ep_key_shift_check') THEN
    ALTER TABLE ensemble_projects ADD CONSTRAINT ep_key_shift_check CHECK (key_shift BETWEEN -12 AND 12);
  END IF;
END $$;

-- 2. Ensemble parts
CREATE TABLE IF NOT EXISTS ensemble_parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES ensemble_projects(id),
  code text NOT NULL,
  label text NOT NULL,
  instrument text NOT NULL DEFAULT 'violin',
  assigned_user_id text REFERENCES profiles(user_id),
  guide_enabled boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ensemble_parts_proj_code_uq ON ensemble_parts (project_id, code);
CREATE INDEX IF NOT EXISTS ensemble_parts_proj_idx ON ensemble_parts (project_id, sort_order ASC);

-- 3. Ensemble members & roles
CREATE TABLE IF NOT EXISTS ensemble_members (
  project_id uuid NOT NULL REFERENCES ensemble_projects(id),
  user_id text NOT NULL REFERENCES profiles(user_id),
  role text NOT NULL DEFAULT 'performer',
  status text NOT NULL DEFAULT 'active',
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz,
  PRIMARY KEY (project_id, user_id),
  CONSTRAINT em_role_check CHECK (role IN ('owner', 'editor', 'performer', 'listener')),
  CONSTRAINT em_status_check CHECK (status IN ('active', 'pending', 'removed', 'left'))
);
CREATE INDEX IF NOT EXISTS ensemble_members_user_idx ON ensemble_members (user_id, status);

-- 4. Ensemble takes (metadata + compressed waveform peaks)
CREATE TABLE IF NOT EXISTS ensemble_takes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES ensemble_projects(id),
  part_id uuid NOT NULL REFERENCES ensemble_parts(id),
  user_id text NOT NULL REFERENCES profiles(user_id),
  file_ref text,
  recording_id uuid REFERENCES recordings(id),
  mime text NOT NULL DEFAULT 'audio/webm',
  duration_ms integer NOT NULL DEFAULT 0,
  size_bytes integer NOT NULL DEFAULT 0,
  tempo_bpm integer,
  latency_ms integer NOT NULL DEFAULT 0,
  peaks jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_selected boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '',
  upload_complete boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ensemble_takes_part_idx ON ensemble_takes (project_id, part_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ensemble_takes_user_idx ON ensemble_takes (user_id);

-- 5. Chunked binary blobs for takes (supports >4MB takes safely in PostgreSQL)
CREATE TABLE IF NOT EXISTS ensemble_take_chunks (
  take_id uuid NOT NULL REFERENCES ensemble_takes(id),
  chunk_index integer NOT NULL,
  data bytea NOT NULL,
  size_bytes integer NOT NULL,
  PRIMARY KEY (take_id, chunk_index)
);

-- 6. Non-destructive multitrack clips
CREATE TABLE IF NOT EXISTS ensemble_clips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES ensemble_projects(id),
  part_id uuid NOT NULL REFERENCES ensemble_parts(id),
  take_id uuid NOT NULL REFERENCES ensemble_takes(id),
  start_ms integer NOT NULL DEFAULT 0,
  in_ms integer NOT NULL DEFAULT 0,
  out_ms integer NOT NULL DEFAULT 0,
  gain_db real NOT NULL DEFAULT 0,
  fade_in_ms integer NOT NULL DEFAULT 10,
  fade_out_ms integer NOT NULL DEFAULT 10,
  muted boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ensemble_clips_proj_idx ON ensemble_clips (project_id, part_id, start_ms ASC);

-- 7. Timestamped comments
CREATE TABLE IF NOT EXISTS ensemble_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES ensemble_projects(id),
  part_id uuid REFERENCES ensemble_parts(id),
  at_ms integer NOT NULL DEFAULT 0,
  author_id text NOT NULL REFERENCES profiles(user_id),
  body text NOT NULL,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ec_body_check CHECK (char_length(body) BETWEEN 1 AND 500)
);
CREATE INDEX IF NOT EXISTS ensemble_comments_proj_idx ON ensemble_comments (project_id, at_ms ASC);

-- 8. Saved exports (mix & stems)
CREATE TABLE IF NOT EXISTS ensemble_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES ensemble_projects(id),
  format text NOT NULL,
  label text NOT NULL DEFAULT 'Mix',
  mime text NOT NULL DEFAULT 'audio/wav',
  file_ref text,
  size_bytes integer NOT NULL DEFAULT 0,
  data bytea,
  duration_ms integer NOT NULL DEFAULT 0,
  created_by text NOT NULL REFERENCES profiles(user_id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ensemble_exports_proj_idx ON ensemble_exports (project_id, created_at DESC);

-- 9. Live WebRTC rooms & signaling
CREATE TABLE IF NOT EXISTS ensemble_live_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES ensemble_projects(id),
  host_id text NOT NULL REFERENCES profiles(user_id),
  mode text NOT NULL DEFAULT 'jam',
  locked boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'open',
  tempo_bpm integer NOT NULL DEFAULT 96,
  start_at_ms bigint,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CONSTRAINT els_mode_check CHECK (mode IN ('jam', 'recital')),
  CONSTRAINT els_status_check CHECK (status IN ('open', 'ended'))
);
CREATE INDEX IF NOT EXISTS ensemble_live_proj_idx ON ensemble_live_sessions (project_id, status);

CREATE TABLE IF NOT EXISTS ensemble_live_participants (
  session_id uuid NOT NULL REFERENCES ensemble_live_sessions(id),
  user_id text NOT NULL REFERENCES profiles(user_id),
  role text NOT NULL DEFAULT 'listener',
  status text NOT NULL DEFAULT 'pending',
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, user_id),
  CONSTRAINT elp_role_check CHECK (role IN ('performer', 'listener')),
  CONSTRAINT elp_status_check CHECK (status IN ('pending', 'active', 'kicked', 'left'))
);

CREATE TABLE IF NOT EXISTS ensemble_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES ensemble_live_sessions(id),
  from_user text NOT NULL REFERENCES profiles(user_id),
  to_user text,
  kind text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ensemble_signals_poll_idx ON ensemble_signals (session_id, created_at ASC);

CREATE TABLE IF NOT EXISTS ensemble_live_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES ensemble_live_sessions(id),
  user_id text REFERENCES profiles(user_id),
  event text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ensemble_live_events_sess_idx ON ensemble_live_events (session_id, created_at DESC);

-- 10. Seed default configurable limits in app_settings (idempotent)
INSERT INTO app_settings (key, value)
VALUES (
  'ensemble_limits',
  '{"takeMaxBytes": 15728640, "takeMaxMs": 480000, "projectMaxBytes": 209715200, "userMaxBytes": 524288000}'::jsonb
)
ON CONFLICT (key) DO NOTHING;

-- 11. Idempotent backfill from existing ensemble_projects & ensemble_tracks
INSERT INTO ensemble_members (project_id, user_id, role, status)
SELECT id, owner_id, 'owner', 'active' FROM ensemble_projects
ON CONFLICT (project_id, user_id) DO NOTHING;

INSERT INTO ensemble_members (project_id, user_id, role, status)
SELECT DISTINCT project_id, user_id, 'performer', 'active' FROM ensemble_tracks
ON CONFLICT (project_id, user_id) DO NOTHING;

INSERT INTO ensemble_parts (project_id, code, label, instrument, assigned_user_id, sort_order)
SELECT
  t.project_id,
  t.part,
  CASE t.part
    WHEN 'violin1' THEN 'Violin 1'
    WHEN 'violin2' THEN 'Violin 2'
    WHEN 'viola' THEN 'Viola'
    WHEN 'cello' THEN 'Cello'
    ELSE initcap(t.part)
  END,
  CASE t.part
    WHEN 'violin1' THEN 'violin'
    WHEN 'violin2' THEN 'violin'
    WHEN 'viola' THEN 'viola'
    WHEN 'cello' THEN 'cello'
    ELSE 'violin'
  END,
  t.user_id,
  CASE t.part
    WHEN 'violin1' THEN 1
    WHEN 'violin2' THEN 2
    WHEN 'viola' THEN 3
    WHEN 'cello' THEN 4
    ELSE 5
  END
FROM ensemble_tracks t
ON CONFLICT (project_id, code) DO NOTHING;
