-- 200+ Violin Practice Songs Catalog (Vietnam & World, Beginner to Advanced)
-- Idempotent migration

CREATE TABLE IF NOT EXISTS songs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  title_en TEXT,
  composer TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'world' CHECK (origin IN ('vn', 'world')),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Cơ bản', 'Sơ cấp', 'Trung cấp', 'Nâng cao')),
  bpm INT NOT NULL CHECK (bpm BETWEEN 30 AND 240),
  beats_per_bar INT NOT NULL DEFAULT 4 CHECK (beats_per_bar BETWEEN 2 AND 12),
  piano_style TEXT NOT NULL DEFAULT 'block' CHECK (piano_style IN ('block', 'arpeggio', 'waltz', 'alberti', 'harpsichord')),
  cello_style TEXT NOT NULL DEFAULT 'sustain' CHECK (cello_style IN ('root', 'root-fifth', 'sustain')),
  description TEXT NOT NULL,
  description_en TEXT,
  measures JSONB NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS songs_active_diff_idx ON songs (is_active, difficulty, sort_order);
CREATE INDEX IF NOT EXISTS songs_origin_idx ON songs (origin) WHERE is_active = true;
