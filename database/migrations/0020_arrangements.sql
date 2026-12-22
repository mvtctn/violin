-- Phòng phối khí: bản phối dựng từ đoạn ghi âm. Chỉ lưu nốt nhạc + lựa chọn phối (không lưu âm thanh).
-- Idempotent.

CREATE TABLE IF NOT EXISTS arrangements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  doc JSONB NOT NULL CHECK (jsonb_typeof(doc) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS arrangements_user_idx ON arrangements (user_id, updated_at DESC);
