-- Bản mix, dạng sóng và tín hiệu hòa tấu từ xa từng bị lưu thành CHUỖI JSON thay vì đối tượng.
-- Mở chuỗi ra thành JSON thật. Idempotent (chỉ đụng các dòng còn là chuỗi).

UPDATE ensemble_projects
SET mix = (mix #>> '{}')::jsonb
WHERE jsonb_typeof(mix) = 'string' AND (mix #>> '{}') LIKE '{%';

-- Client cũ từng trải chuỗi thành từng ký tự ("0": "{", "1": "\""...): bỏ các khóa toàn chữ số đó.
UPDATE ensemble_projects p
SET mix = p.mix - ARRAY(SELECT k FROM jsonb_object_keys(p.mix) AS k WHERE k ~ '^[0-9]+$')
WHERE jsonb_typeof(p.mix) = 'object'
  AND EXISTS (SELECT 1 FROM jsonb_object_keys(CASE WHEN jsonb_typeof(p.mix) = 'object' THEN p.mix ELSE '{}'::jsonb END) AS k WHERE k ~ '^[0-9]+$');

UPDATE ensemble_takes
SET peaks = (peaks #>> '{}')::jsonb
WHERE jsonb_typeof(peaks) = 'string' AND (peaks #>> '{}') LIKE '[%';

UPDATE ensemble_signals
SET payload = (payload #>> '{}')::jsonb
WHERE jsonb_typeof(payload) = 'string' AND (payload #>> '{}') LIKE '{%';
