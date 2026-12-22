-- Scale & performance indexes for high concurrency (10,000+ users)
-- Safe to re-run (idempotent)

CREATE INDEX IF NOT EXISTS profiles_leaderboard_idx
  ON profiles (xp DESC, streak DESC, total_minutes DESC, created_at ASC)
  WHERE user_id <> '__deleted_user__' AND NOT is_minor;

CREATE INDEX IF NOT EXISTS profiles_public_handle_idx
  ON profiles (lower(handle))
  WHERE public_profile = true AND is_minor = false AND handle IS NOT NULL;

CREATE INDEX IF NOT EXISTS recitals_share_code_upper_idx
  ON recitals (upper(share_code));

CREATE INDEX IF NOT EXISTS submissions_ungraded_assign_idx
  ON submissions (assignment_id)
  WHERE grade IS NULL;

CREATE INDEX IF NOT EXISTS class_live_signals_poll_idx
  ON class_live_signals (session_id, id);

CREATE INDEX IF NOT EXISTS class_live_participants_active_idx
  ON class_live_participants (session_id, last_seen_at DESC);
