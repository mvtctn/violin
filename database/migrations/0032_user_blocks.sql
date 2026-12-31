-- Chặn người dùng: App Store và Google Play đòi có khi ứng dụng cho người dùng trao đổi với nhau.
-- Phải chạy trước khi đưa mã mới lên: xóa tài khoản và phòng hòa tấu đều đọc bảng này.
CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_id text NOT NULL REFERENCES profiles(user_id),
  blocked_id text NOT NULL REFERENCES profiles(user_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT user_blocks_self_check CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS user_blocks_blocked_idx ON user_blocks (blocked_id);
