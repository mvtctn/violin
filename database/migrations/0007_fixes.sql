-- Fixes v2.5: prevent duplicate ensemble tracks per user/part in a project (idempotent)
CREATE UNIQUE INDEX IF NOT EXISTS ensemble_tracks_user_part_uq
  ON ensemble_tracks (project_id, user_id, part);
