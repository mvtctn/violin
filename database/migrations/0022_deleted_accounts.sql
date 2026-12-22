-- Dấu "đã xóa": phiên đăng nhập phát hành trước lúc xóa không được dùng lại để dựng lại hồ sơ.
-- Chỉ giữ mã băm của user_id, không giữ email hay tên. Idempotent.

CREATE TABLE IF NOT EXISTS deleted_accounts (
  user_hash TEXT PRIMARY KEY,
  deleted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
