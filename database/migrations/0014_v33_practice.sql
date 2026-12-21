-- 0014_v33_practice.sql: Add optional song_id on recordings (idempotent, no DROP)
ALTER TABLE recordings ADD COLUMN IF NOT EXISTS song_id text;
