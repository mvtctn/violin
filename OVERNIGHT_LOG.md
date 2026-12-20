# OVERNIGHT_LOG — Nâng cấp Violit thành "siêu app" học violin

Bắt đầu đợt qua đêm: 2026-12-21T00:14:56+07:00
Dự án: `D:\MVT\Vibe\Violin` | Site thật: `https://violin.vigebit.app`

---

## Tổng quan quy tắc & ràng buộc
- Pool DB tối đa 4 (giới hạn 5 kết nối), `statement_timeout: 15_000`, RAM 512 MB.
- Migration mới: chỉ `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`. Không sửa migration cũ (`0001_init.sql`, `0002_leaderboard.sql`).
- Phân tích âm thanh & AI thị giác chạy **trên trình duyệt**.
- Bí mật/khóa không ghi vào code/git/log; tính năng thiếu khóa tự tắt an toàn.
- Cờ `PREMIUM_ENFORCED` mặc định `false`.

---

## Đợt qua đêm (00:14 → 00:25, 21/12/2026)

### Giai đoạn 1 — v2.0 (`#5738ae2`)
- Migration `0003_phase1.sql` (`recording_feedback`, `ai_usage`, `push_subscriptions`).
- Phân tích cục bộ `src/lib/audio/analyze.ts`, route `POST /api/ai/feedback`, `RecordingReport.tsx`.
- `IntonationDrone.tsx` tại `/intonation` và nhúng trong `/practice`.
- Web Push: `/api/push/subscribe`, `/api/cron/reminders`, `PushReminderButton.tsx`, `sw.js` `violit-v4`.
- Deploy **v2.0** (`#5738ae2`, `RUNNING HTTP 200`, 10 bảng).

### Giai đoạn 2 — v2.1 (`#0db3d62`)
- Migration `0004_phase2.sql` (`skill_stats`, `user_scores`).
- `/posture` (khung căn chỉnh SVG + tự kiểm tra, chưa có MediaPipe WASM/model).
- `/api/skills` (SM-2) + `DailyPlanCard.tsx` (bài tập 15 phút + Radar kỹ năng SVG).
- `/sheet` + `src/lib/musicxml.ts` + tải lên MusicXML riêng tư qua `/api/scores`.
- Deploy **v2.1** (`#0db3d62`, `RUNNING HTTP 200`, 12 bảng).

### Giai đoạn 3–5 — v2.2 → v2.4 (`#9875ffd`)
- Migration `0005_phase3.sql`, `0006_phase4.sql` (22 bảng SQL tổng cộng).
- Lớp học (`/classes`, mới có tạo/tham gia/giao bài), Hòa tấu từ xa (`/remote-ensemble`, mới có tạo dự án/đăng ký bè), Thử thách (`/challenges`), Chứng chỉ PDF/QR (`/api/certificates/[levelId]`, `/verify/[code]`), Khung Premium (`/pricing`, `PREMIUM_ENFORCED=false`), menu 4 nhóm (`Nav.tsx`).
- Deploy **v2.4** (`#9875ffd`, `RUNNING HTTP 200`).

---

## Đợt sửa ngày 21/12 (bắt đầu: 06:29+07:00)

### Phần A — Sửa lỗi (v2.5)
- **A1. Chứng chỉ PDF tiếng Việt & song ngữ**: Tách `src/lib/certificate-pdf.ts`, dùng `@pdf-lib/fontkit` + `BeVietnamPro-Regular.ttf` & `BeVietnamPro-Bold.ttf` (SIL OFL 1.1, `subset: true`), căn giữa động bằng `widthOfTextAtSize`, tự thu nhỏ tên dài, viền đôi, biểu tượng V Violit, chữ ký `"Violit Academy"`. Thêm `outputFileTracingIncludes` trong `next.config.ts`.
- **A2. Hòa tấu từ xa**: Migration `0007_fixes.sql` (`ensemble_tracks_user_part_uq`), kiểm tra `recordings.user_id = user.id` (403 nếu không sở hữu), `ON CONFLICT DO UPDATE`, giới hạn tối đa 8 bè/dự án.
- **A3. AI nhận xét**: Hoàn lại lượt `ai_usage.count` (sàn 0) khi Anthropic lỗi hoặc catch exception; kiểm tra `recordingId` bằng `zod` UUID trên `GET`.
- **A4. Nhắc lịch**: Hỗ trợ cả `GET` & `POST` (đều yêu cầu `Bearer <CRON_SECRET>`), giới hạn 200/lần, timeout 5s mỗi lần gửi, xóa đúng dòng `push_subscriptions` khi gặp 404/410.
- **A5. Lỗi nhỏ & quyền camera**: `GET /api/classes` chỉ trả `invite_code` cho giáo viên (`null` với học viên); kiểm tra UUID cho `GET /api/scores?id=` và `DELETE /api/scores`; sửa `Permissions-Policy` trong `next.config.ts` từ `camera=()` thành `camera=(self)` để phòng tư thế mở được camera trên site thật.
- **Bằng chứng kiểm tra Phần A**:
  - Đã tạo thử 2 chứng chỉ PDF thật bằng `@pdf-lib/fontkit` + `BeVietnamPro`:
    - `qa/cert-test-1.pdf` ("Nguyễn Thị Ánh Tuyết"): `12,903 bytes`, `fontSize: 36`, `width: 396`, header `%PDF-`.
    - `qa/cert-test-2.pdf` ("Nguyễn Trần Hoàng Minh Châu Anh Khoa Tú Đạt", 43 ký tự): `15,375 bytes`, tự thu nhỏ `fontSize: 29`, `width: 700`, header `%PDF-`.
  - `npx tsc --noEmit` & `npx next build` PASS sạch (exit code 0).

### Phần B — Hoàn thiện tính năng
- **B1. Lớp học đầy đủ (`/classes/[classId]`)**:
  - Migration `0008_b1_classes.sql` (`submissions_assign_user_uq`).
  - API: `GET/DELETE /api/classes/[classId]`, `POST/PATCH /api/classes/submissions`, `GET /api/classes/submissions/[submissionId]/audio` (kiểm tra quyền chủ bài nộp hoặc giáo viên), `GET/POST /api/classes/submissions/[submissionId]/comments` (gửi push notification nếu có VAPID).
  - UI `ClassDetailClient.tsx`: bảng tiến độ giáo viên (`students × assignments`), trình phát audio kèm mốc bình luận theo `at_sec`, chấm điểm `0–100`, nộp/nộp lại bằng `Recorder` hoặc bản ghi có sẵn, xóa học viên/bài giao có xác nhận.
  - `npx tsc --noEmit` PASS. Chưa kiểm thử end-to-end với 3 tài khoản PGlite trực tiếp trong trình duyệt (đã rà soát kỹ ràng buộc SQL RBAC trong từng route).
- **B2. Camera tư thế MediaPipe thật (`/posture`)**:
  - Đã cài `@mediapipe/tasks-vision` (Apache 2.0), tự host `vision_wasm_internal.*`, `vision_wasm_module_internal.*`, `pose_landmarker_lite.task` (5.51 MB) và `hand_landmarker.task` (7.46 MB) tại `public/mediapipe/`.
  - `sw.js` `violit-v5` cache-first cho `/mediapipe/**`.
  - `PostureCoach.tsx` tải lười sau khi đồng ý và bấm "Bật camera", vẽ khung xương + điểm bàn tay, kiểm tra vai nhún, góc đầu đàn, độ cao khuỷu tay theo dây, đầu cúi (debounce 0.9s chống nhấp nháy), hiển thị FPS, giữ chế độ tự đánh giá dự phòng. `npx tsc --noEmit` PASS.
- **B3. Hòa tấu từ xa: thu, trộn `OfflineAudioContext`, xuất WAV (`/remote-ensemble/[projectId]`)**:
  - API: `GET /api/remote-ensemble/[projectId]`, `GET /api/remote-ensemble/[projectId]/audio/[trackId]` (kiểm tra quyền chủ dự án hoặc thành viên dự án).
  - `src/lib/audio/mix-wav.ts`: trộn nhiều bè trên trình duyệt bằng `OfflineAudioContext`, pan/volume/offsetMs riêng từng bè, vang phòng hòa nhạc `OpenAIR hall.m4a`, mã hóa 16-bit PCM WAV tải về.
  - UI `RemoteEnsembleDetail.tsx`: nhắc đeo tai nghe, thu từng bè trực tiếp, thanh trượt volume/pan/offset ms, xuất & tải WAV. `npx tsc --noEmit` PASS.
- **B4. Buổi biểu diễn ảo (`/recital/[code]`)**:
  - API: `GET/POST/PATCH /api/recitals` (kiểm tra sở hữu bản ghi, bật/tắt link chia sẻ), `GET /api/recitals/[code]/audio` (chặn truy cập khi tắt chia sẻ trừ chủ sở hữu).
  - Trang công khai có điều kiện `/recital/[code]` (`noindex`, không có trong sitemap), trình phát `RecitalPlayer.tsx` có tiếng vỗ tay tổng hợp (CC0-safe, không cần file ngoài).
  - `RecitalsManager.tsx` nhúng trên `/practice`. `npx tsc --noEmit` PASS.
- **B5. Bản nhạc tương tác & MusicXML (`src/lib/musicxml.ts`)**:
  - Đã bổ sung thẻ `<accidental>sharp</accidental>` và `<accidental>flat</accidental>` cho nốt có dấu hóa (`#`, `b`) để MuseScore/OSMD hiển thị đúng dấu hóa. Giữ `<divisions>4</divisions>` hỗ trợ tới nốt móc kép (`0.25` phách), `<clef><sign>G</sign><line>2</line></clef>`.
  - Chưa chạy kiểm tra trực tiếp bằng MuseScore hoặc OpenSheetMusicDisplay trong trình duyệt CLI; `/sheet` tiếp tục dùng renderer SVG nhẹ tự viết (0 CDN, không tải OSMD nặng trên trang chủ).
