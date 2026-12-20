# OVERNIGHT_LOG — Nâng cấp Violit thành "siêu app" học violin

Bắt đầu: 2026-12-21T00:14:56+07:00
Dự án: `D:\MVT\Vibe\Violin` | Site thật: `https://violin.vigebit.app`

---

## Tổng quan quy tắc & ràng buộc
- Pool DB tối đa 4 (giới hạn 5 kết nối), `statement_timeout: 15_000`, RAM 512 MB.
- Migration mới: chỉ `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`. Không sửa migration cũ (`0001_init.sql`, `0002_leaderboard.sql`).
- Phân tích âm thanh & AI thị giác chạy **trên trình duyệt**.
- Bí mật/khóa không ghi vào code/git/log; tính năng thiếu khóa tự tắt an toàn.
- Cờ `PREMIUM_ENFORCED` mặc định `false`.

---

## Tiến độ từng giai đoạn
*(Sẽ cập nhật liên tục sau mỗi giai đoạn)*

### Khởi động
- Đã kiểm tra cấu trúc dự án (`database/migrations/0001_init.sql`, `0002_leaderboard.sql`, `src/lib/db.ts`, `src/lib/api.ts`, `src/components/Nav.tsx`, `src/app/(app)/practice/page.tsx`).

### Giai đoạn 1 — v2.0 (AI feedback + Intonation drone + Push reminders)
- **Migration**: `database/migrations/0003_phase1.sql` (`recording_feedback`, `ai_usage`, `push_subscriptions`).
- **1.1 AI nhận xét bản ghi**:
  - Phân tích cục bộ trên trình duyệt tại `src/lib/audio/analyze.ts` (onset detection, YIN pitch, DTW alignment, vibrato Hz/cent, pitch stability, scratch ratio, volume evenness).
  - Route `POST /api/ai/feedback` (chỉ nhận JSON tóm tắt, yêu cầu `consent: true`, giới hạn 10 lần/ngày, thiếu `ANTHROPIC_API_KEY` thì trả `{ enabled: false }`).
  - UI `RecordingReport.tsx` tích hợp trong `Recorder.tsx` (đồ thị SVG, thanh xanh/vàng/đỏ, nghe lại đoạn sai, hộp đồng ý AI).
- **1.2 Âm nền (Drone) & Luyện cao độ**:
  - Component `IntonationDrone.tsx` (chọn nốt gốc, kèm quãng 5, Just vs Equal Intonation, chế độ đo micro + tần số phách Hz).
  - Trang `/intonation` và nhúng bản compact vào `/practice`.
- **1.3 Thông báo đẩy (Web Push)**:
  - Route `GET/POST/DELETE /api/push/subscribe`, cron route `POST /api/cron/reminders` (bảo vệ bằng `CRON_SECRET`), nút `PushReminderButton.tsx` trên `/schedule`, `sw.js` `violit-v4` xử lý `push` & `notificationclick`.
  - Việc chủ dự án cần làm sáng mai: đặt biến môi trường `ANTHROPIC_API_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` trên Vigebit nếu muốn bật AI nhận xét và Web Push.
- **Kiểm tra**: `npx tsc --noEmit` & `npx next build` PASS.

