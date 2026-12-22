-- Đánh dấu ngày đã nhắc để mỗi buổi tập chỉ nhắc một lần, kể cả khi việc định kỳ chạy trễ hoặc trùng.
ALTER TABLE schedules ADD COLUMN IF NOT EXISTS last_reminded_on date;

-- Bài học hoàn thành do tự đánh giá hoặc chỉ thu âm ("đã tập"), chưa được máy chấm ("đã đạt").
ALTER TABLE lesson_progress ADD COLUMN IF NOT EXISTS self_reported boolean NOT NULL DEFAULT false;

-- Chỉ mục cho các khóa ngoại còn thiếu: xóa tài khoản, lớp hay bản ghi không phải quét cả bảng.
CREATE INDEX IF NOT EXISTS admin_audit_actor_id_fk_idx ON admin_audit (actor_id);
CREATE INDEX IF NOT EXISTS app_settings_updated_by_fk_idx ON app_settings (updated_by);
CREATE INDEX IF NOT EXISTS broadcasts_created_by_fk_idx ON broadcasts (created_by);
CREATE INDEX IF NOT EXISTS class_announcements_author_id_fk_idx ON class_announcements (author_id);
CREATE INDEX IF NOT EXISTS class_audit_actor_id_fk_idx ON class_audit (actor_id);
CREATE INDEX IF NOT EXISTS class_live_participants_user_id_fk_idx ON class_live_participants (user_id);
CREATE INDEX IF NOT EXISTS class_live_sessions_host_id_fk_idx ON class_live_sessions (host_id);
CREATE INDEX IF NOT EXISTS class_live_signals_from_user_id_fk_idx ON class_live_signals (from_user_id);
CREATE INDEX IF NOT EXISTS comments_author_id_fk_idx ON comments (author_id);
CREATE INDEX IF NOT EXISTS comments_submission_id_fk_idx ON comments (submission_id);
CREATE INDEX IF NOT EXISTS content_reports_handled_by_fk_idx ON content_reports (handled_by);
CREATE INDEX IF NOT EXISTS content_reports_reporter_id_fk_idx ON content_reports (reporter_id);
CREATE INDEX IF NOT EXISTS coupons_created_by_fk_idx ON coupons (created_by);
CREATE INDEX IF NOT EXISTS ensemble_clips_part_id_fk_idx ON ensemble_clips (part_id);
CREATE INDEX IF NOT EXISTS ensemble_clips_take_id_fk_idx ON ensemble_clips (take_id);
CREATE INDEX IF NOT EXISTS ensemble_comments_author_id_fk_idx ON ensemble_comments (author_id);
CREATE INDEX IF NOT EXISTS ensemble_comments_part_id_fk_idx ON ensemble_comments (part_id);
CREATE INDEX IF NOT EXISTS ensemble_exports_created_by_fk_idx ON ensemble_exports (created_by);
CREATE INDEX IF NOT EXISTS ensemble_live_events_user_id_fk_idx ON ensemble_live_events (user_id);
CREATE INDEX IF NOT EXISTS ensemble_live_participants_user_id_fk_idx ON ensemble_live_participants (user_id);
CREATE INDEX IF NOT EXISTS ensemble_live_sessions_host_id_fk_idx ON ensemble_live_sessions (host_id);
CREATE INDEX IF NOT EXISTS ensemble_parts_assigned_user_id_fk_idx ON ensemble_parts (assigned_user_id);
CREATE INDEX IF NOT EXISTS ensemble_projects_class_id_fk_idx ON ensemble_projects (class_id);
CREATE INDEX IF NOT EXISTS ensemble_projects_owner_id_fk_idx ON ensemble_projects (owner_id);
CREATE INDEX IF NOT EXISTS ensemble_signals_from_user_fk_idx ON ensemble_signals (from_user);
CREATE INDEX IF NOT EXISTS ensemble_takes_part_id_fk_idx ON ensemble_takes (part_id);
CREATE INDEX IF NOT EXISTS ensemble_takes_recording_id_fk_idx ON ensemble_takes (recording_id);
CREATE INDEX IF NOT EXISTS ensemble_tracks_recording_id_fk_idx ON ensemble_tracks (recording_id);
CREATE INDEX IF NOT EXISTS ensemble_tracks_user_id_fk_idx ON ensemble_tracks (user_id);
CREATE INDEX IF NOT EXISTS plan_price_history_changed_by_fk_idx ON plan_price_history (changed_by);
CREATE INDEX IF NOT EXISTS recitals_recording_id_fk_idx ON recitals (recording_id);
CREATE INDEX IF NOT EXISTS recitals_user_id_fk_idx ON recitals (user_id);
CREATE INDEX IF NOT EXISTS secrets_created_by_fk_idx ON secrets (created_by);
CREATE INDEX IF NOT EXISTS site_banners_created_by_fk_idx ON site_banners (created_by);
CREATE INDEX IF NOT EXISTS submissions_recording_id_fk_idx ON submissions (recording_id);
CREATE INDEX IF NOT EXISTS submissions_user_id_fk_idx ON submissions (user_id);
CREATE INDEX IF NOT EXISTS teacher_applications_reviewer_id_fk_idx ON teacher_applications (reviewer_id);
CREATE INDEX IF NOT EXISTS teacher_applications_user_id_fk_idx ON teacher_applications (user_id);
CREATE INDEX IF NOT EXISTS teacher_verifications_reviewer_id_fk_idx ON teacher_verifications (reviewer_id);
