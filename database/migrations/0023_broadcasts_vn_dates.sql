-- 0023: gửi thông báo theo lô, từ chối nhận email thông báo, ngày tập theo giờ Việt Nam. Chạy lại nhiều lần vẫn an toàn.

-- 1. Tiến độ gửi thông báo hàng loạt (gửi dở thì cron chạy tiếp từ `cursor`)
ALTER TABLE broadcasts ADD COLUMN IF NOT EXISTS cursor text NOT NULL DEFAULT '';
ALTER TABLE broadcasts ADD COLUMN IF NOT EXISTS target_count integer;
ALTER TABLE broadcasts ADD COLUMN IF NOT EXISTS failed_count integer NOT NULL DEFAULT 0;
ALTER TABLE broadcasts ADD COLUMN IF NOT EXISTS locked_at timestamptz;

-- 2. Người dùng có thể từ chối nhận email thông báo chung (email về lớp học, tài khoản vẫn gửi)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS email_announcements boolean NOT NULL DEFAULT true;

-- 3. Ngày tập theo giờ Việt Nam. Trước đây mã không ghi cột này nên mọi dòng cũ đều là ngày UTC của created_at.
ALTER TABLE practice_sessions ALTER COLUMN practice_date SET DEFAULT ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date);
UPDATE practice_sessions
SET practice_date = (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
WHERE practice_date <> (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
