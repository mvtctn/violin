-- B1: One active submission per (assignment_id, user_id) so resubmitting replaces cleanly (idempotent)
CREATE UNIQUE INDEX IF NOT EXISTS submissions_assign_user_uq
  ON submissions (assignment_id, user_id);
