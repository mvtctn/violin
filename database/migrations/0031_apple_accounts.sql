-- Đăng nhập bằng Apple: nối mã người dùng của Apple với hồ sơ Violit. Idempotent.
-- refresh_token được mã hóa ở ứng dụng, chỉ dùng để hủy quyền với Apple khi người dùng xóa tài khoản.

CREATE TABLE IF NOT EXISTS apple_accounts (
  apple_sub text PRIMARY KEY,
  user_id text NOT NULL REFERENCES profiles(user_id),
  refresh_token text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS apple_accounts_user_idx ON apple_accounts (user_id);
