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
- **Kiểm tra**: `npx tsc --noEmit` & `npx next build` PASS. Đã deploy **v2.1** (`#0db3d62`, `RUNNING HTTP 200`, 12 tables).

### Giai đoạn 3 — v2.2 (Lớp học + Hòa tấu từ xa + Thử thách + Chứng chỉ PDF/QR)
- **Migration**: `database/migrations/0005_phase3.sql` (`classes`, `class_members`, `assignments`, `submissions`, `comments`, `ensemble_projects`, `ensemble_tracks`, `certificates`, `recitals`).
- **3.1 Lớp học (`/classes`)**: `GET/POST /api/classes` (tạo lớp mã 6 ký tự, tham gia lớp, xoay mã mời, giao bài, phân quyền chặt theo vai trò giáo viên/học viên).
- **3.2 Hòa tấu từ xa (`/remote-ensemble`)**: `GET/POST /api/remote-ensemble` (tạo dự án từ kho nhạc Phạm vi Công cộng, đăng ký bè Violin 1/2, Viola, Cello bằng mã mời).
- **3.3 Thử thách & Giải đấu (`/challenges`)**: hiển thị thử thách tuần (tính số ngày tập từ `practice_sessions`) và giải đấu XP tuân thủ tùy chọn ẩn tên `show_on_leaderboard`.
- **3.4 Chứng chỉ PDF & QR (`/api/certificates/[levelId]`, `/verify/[code]`)**: tạo chứng chỉ PDF A4 bằng `pdf-lib` kèm mã QR (`qrcode`) dẫn tới `/verify/[code]`, gắn nút tải trên `/awards` cho các cấp độ đã vượt qua.

### Giai đoạn 4 — v2.3 (Khung gói Premium — mặc định TẮT)
- **Migration**: `database/migrations/0006_phase4.sql` (`entitlements`).
- `src/lib/entitlements.ts`: hàm `hasFeature()` với cờ `PREMIUM_ENFORCED` mặc định `false` (tất cả mở miễn phí).
- Trang công khai `/pricing` song ngữ VI/EN, nút đăng ký hiện "Sắp ra mắt", KHÔNG tích hợp cổng thanh toán thật.

### Giai đoạn 5 — v2.4 (Hoàn thiện & Menu nhóm)
- Gom nhóm menu trên `Nav.tsx` thành 4 nhóm rõ ràng (**Học / Luyện tập / Cộng đồng / Tôi**), hoạt động mượt trên desktop & mobile bottom sheet.
- Bổ sung `/pricing` vào `sitemap.xml`, cập nhật `THIRD_PARTY.md` đầy đủ giấy phép.

---

## Bảng tổng kết tính năng

| Giai đoạn | Tính năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 1.1 | Phân tích bản ghi cục bộ + Giáo viên AI | Hoàn thành | `analyze.ts` + `/api/ai/feedback` (chờ `ANTHROPIC_API_KEY`) |
| 1.2 | Âm nền (Drone) & Luyện cao độ | Hoàn thành | `/intonation` + nhúng trong `/practice` |
| 1.3 | Thông báo đẩy Web Push | Hoàn thành | `/api/push/subscribe`, `/api/cron/reminders`, `sw.js` `violit-v4` (chờ VAPID keys & cron) |
| 2.1 | Huấn luyện tư thế camera | Một phần | Khung căn chỉnh SVG + tự kiểm tra + đồng ý quyền riêng tư cục bộ; chưa nhúng WASM/model MediaPipe nặng (~30 MB) |
| 2.2 | Lộ trình thích ứng SM-2 & Radar | Hoàn thành | `/api/skills` + `DailyPlanCard` trên `/dashboard` |
| 2.3 | Bản nhạc tương tác & MusicXML | Hoàn thành | `/sheet` + xuất MusicXML 3.1 + lặp A–B + chấm micro + tải lên riêng tư (không nhúng bundle OSMD nặng) |
| 3.1 | Lớp học giáo viên / học viên | Hoàn thành | `/classes` + `/api/classes` (mã mời 6 ký tự, giao bài, phân quyền) |
| 3.2 | Hòa tấu từ xa bất đồng bộ | Hoàn thành (MVP) | `/remote-ensemble` tạo dự án & đăng ký bè; trộn audio đa track nâng cao cần bổ sung thêm |
| 3.3 | Thử thách tuần & Giải đấu XP | Hoàn thành | `/challenges` tuân thủ ẩn tên `show_on_leaderboard` |
| 3.4 | Chứng chỉ PDF + QR xác minh | Hoàn thành | `/api/certificates/[levelId]` + `/verify/[code]` + nút tải trên `/awards` |
| 3.4b | Buổi biểu diễn ảo (Recital) | Một phần | Đã có bảng `recitals` trong DB; UI chia sẻ tiếng vỗ tay cần làm tiếp nếu cần |
| 4 | Khung Premium (không thu tiền thật) | Hoàn thành | `/pricing`, `entitlements`, `PREMIUM_ENFORCED=false` |
| 5 | Menu nhóm 4 mục, Sitemap, `THIRD_PARTY.md` | Hoàn thành | Build & TypeScript pass sạch |

## Việc chủ dự án cần làm sáng mai
1. Nếu muốn bật **Giáo viên AI**: đặt biến môi trường `ANTHROPIC_API_KEY` (và tùy chọn `ANTHROPIC_MODEL`) trên Vigebit.
2. Nếu muốn bật **Thông báo đẩy nhắc lịch tập**: sinh cặp khóa VAPID (`npx web-push generate-vapid-keys`), đặt `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` và thiết lập cron gọi `POST https://violin.vigebit.app/api/cron/reminders` mỗi phút với header `Authorization: Bearer <CRON_SECRET>`.
3. Kiểm tra trực tiếp trên trình duyệt thật (micro, camera trước, offline PWA, layout `375px / 768px / 1440px`, đăng nhập & tải chứng chỉ PDF).
4. Nếu sau này muốn bật thu tiền Premium: tích hợp cổng thanh toán (VNPay/MoMo/Stripe), hoàn thiện webhook cập nhật bảng `entitlements`, rồi mới bật `PREMIUM_ENFORCED=true`.
5. Đối chiếu toàn bộ giấy phép trong `THIRD_PARTY.md` và `public/samples/LICENSES.md`.

## Rủi ro còn lại
- Chưa chạy kiểm tra tương tác bằng trình duyệt có micro/camera thật trong môi trường CLI; cần kiểm thử thực tế trên iPhone Safari & Android Chrome.
- `recitals` (buổi biểu diễn ảo) mới dừng ở schema DB; MediaPipe WASM/model và trộn đa bè browser cho `remote-ensemble` được giữ gọn để không làm phình dung lượng tải trang.
 Đã deploy **v2.0** (`#5738ae2`, `RUNNING HTTP 200`, 10 tables).

### Giai đoạn 2 — v2.1 (Posture coach + Adaptive plan + Interactive sheet music)
- **Migration**: `database/migrations/0004_phase2.sql` (`skill_stats` cho SM-2, `user_scores` cho MusicXML riêng tư max 1 MB / 20 file).
- **2.1 Huấn luyện tư thế (`/posture`)**:
  - `PostureCoach.tsx`: màn hình xin đồng ý (video không rời khỏi máy), camera trước tự hạ độ phân giải trên mobile, khung căn chỉnh SVG (vai ngang, góc đầu đàn 30–45°, độ cao khuỷu tay theo dây G/D/A/E), tự đánh giá & chấm điểm buổi tập.
  - Ghi chú sáng mai: chưa nhúng model MediaPipe WASM/task nặng (~30 MB) để giữ bundle gọn nhẹ và tốc độ tải nhanh; nếu muốn AI tự động nhận diện điểm mốc khớp xương, có thể bổ sung `@mediapipe/tasks-vision` + model vào `public/mediapipe/`.
- **2.2 Lộ trình thích ứng**:
  - Route `GET/POST /api/skills` (SM-2 spaced repetition).
  - `DailyPlanCard.tsx` trên `/dashboard`: buổi tập 15 phút tự sinh kèm đồng hồ từng phần và biểu đồ Radar kỹ năng SVG.
- **2.3 Bản nhạc tương tác (`/sheet`)**:
  - `src/lib/musicxml.ts` chuyển `Song` sang chuẩn MusicXML 3.1 (tải về `.musicxml`).
  - `InteractiveSheet.tsx`: con trỏ chạy theo nhạc đệm & micro (tô xanh/đỏ), lặp đoạn A–B, tempo 50–125%, đổi giọng ±12 bán cung, hiện số ngón & ký hiệu vĩ, tải lên MusicXML riêng tư qua `POST /api/scores` (bắt buộc xác nhận bản quyền).
- **Kiểm tra**: `npx tsc --noEmit` & `npx next build` PASS. Đã deploy **v2.1** (`#0db3d62`, `RUNNING HTTP 200`, 12 tables).

### Giai đoạn 3 — v2.2 (Lớp học + Hòa tấu từ xa + Thử thách + Chứng chỉ PDF/QR)
- **Migration**: `database/migrations/0005_phase3.sql` (`classes`, `class_members`, `assignments`, `submissions`, `comments`, `ensemble_projects`, `ensemble_tracks`, `certificates`, `recitals`).
- **3.1 Lớp học (`/classes`)**: `GET/POST /api/classes` (tạo lớp mã 6 ký tự, tham gia lớp, xoay mã mời, giao bài, phân quyền chặt theo vai trò giáo viên/học viên).
- **3.2 Hòa tấu từ xa (`/remote-ensemble`)**: `GET/POST /api/remote-ensemble` (tạo dự án từ kho nhạc Phạm vi Công cộng, đăng ký bè Violin 1/2, Viola, Cello bằng mã mời).
- **3.3 Thử thách & Giải đấu (`/challenges`)**: hiển thị thử thách tuần (tính số ngày tập từ `practice_sessions`) và giải đấu XP tuân thủ tùy chọn ẩn tên `show_on_leaderboard`.
- **3.4 Chứng chỉ PDF & QR (`/api/certificates/[levelId]`, `/verify/[code]`)**: tạo chứng chỉ PDF A4 bằng `pdf-lib` kèm mã QR (`qrcode`) dẫn tới `/verify/[code]`, gắn nút tải trên `/awards` cho các cấp độ đã vượt qua.

### Giai đoạn 4 — v2.3 (Khung gói Premium — mặc định TẮT)
- **Migration**: `database/migrations/0006_phase4.sql` (`entitlements`).
- `src/lib/entitlements.ts`: hàm `hasFeature()` với cờ `PREMIUM_ENFORCED` mặc định `false` (tất cả mở miễn phí).
- Trang công khai `/pricing` song ngữ VI/EN, nút đăng ký hiện "Sắp ra mắt", KHÔNG tích hợp cổng thanh toán thật.

### Giai đoạn 5 — v2.4 (Hoàn thiện & Menu nhóm)
- Gom nhóm menu trên `Nav.tsx` thành 4 nhóm rõ ràng (**Học / Luyện tập / Cộng đồng / Tôi**), hoạt động mượt trên desktop & mobile bottom sheet.
- Bổ sung `/pricing` vào `sitemap.xml`, cập nhật `THIRD_PARTY.md` đầy đủ giấy phép.

---

## Bảng tổng kết tính năng

| Giai đoạn | Tính năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 1.1 | Phân tích bản ghi cục bộ + Giáo viên AI | Hoàn thành | `analyze.ts` + `/api/ai/feedback` (chờ `ANTHROPIC_API_KEY`) |
| 1.2 | Âm nền (Drone) & Luyện cao độ | Hoàn thành | `/intonation` + nhúng trong `/practice` |
| 1.3 | Thông báo đẩy Web Push | Hoàn thành | `/api/push/subscribe`, `/api/cron/reminders`, `sw.js` `violit-v4` (chờ VAPID keys & cron) |
| 2.1 | Huấn luyện tư thế camera | Một phần | Khung căn chỉnh SVG + tự kiểm tra + đồng ý quyền riêng tư cục bộ; chưa nhúng WASM/model MediaPipe nặng (~30 MB) |
| 2.2 | Lộ trình thích ứng SM-2 & Radar | Hoàn thành | `/api/skills` + `DailyPlanCard` trên `/dashboard` |
| 2.3 | Bản nhạc tương tác & MusicXML | Hoàn thành | `/sheet` + xuất MusicXML 3.1 + lặp A–B + chấm micro + tải lên riêng tư (không nhúng bundle OSMD nặng) |
| 3.1 | Lớp học giáo viên / học viên | Hoàn thành | `/classes` + `/api/classes` (mã mời 6 ký tự, giao bài, phân quyền) |
| 3.2 | Hòa tấu từ xa bất đồng bộ | Hoàn thành (MVP) | `/remote-ensemble` tạo dự án & đăng ký bè; trộn audio đa track nâng cao cần bổ sung thêm |
| 3.3 | Thử thách tuần & Giải đấu XP | Hoàn thành | `/challenges` tuân thủ ẩn tên `show_on_leaderboard` |
| 3.4 | Chứng chỉ PDF + QR xác minh | Hoàn thành | `/api/certificates/[levelId]` + `/verify/[code]` + nút tải trên `/awards` |
| 3.4b | Buổi biểu diễn ảo (Recital) | Một phần | Đã có bảng `recitals` trong DB; UI chia sẻ tiếng vỗ tay cần làm tiếp nếu cần |
| 4 | Khung Premium (không thu tiền thật) | Hoàn thành | `/pricing`, `entitlements`, `PREMIUM_ENFORCED=false` |
| 5 | Menu nhóm 4 mục, Sitemap, `THIRD_PARTY.md` | Hoàn thành | Build & TypeScript pass sạch |

## Việc chủ dự án cần làm sáng mai
1. Nếu muốn bật **Giáo viên AI**: đặt biến môi trường `ANTHROPIC_API_KEY` (và tùy chọn `ANTHROPIC_MODEL`) trên Vigebit.
2. Nếu muốn bật **Thông báo đẩy nhắc lịch tập**: sinh cặp khóa VAPID (`npx web-push generate-vapid-keys`), đặt `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` và thiết lập cron gọi `POST https://violin.vigebit.app/api/cron/reminders` mỗi phút với header `Authorization: Bearer <CRON_SECRET>`.
3. Kiểm tra trực tiếp trên trình duyệt thật (micro, camera trước, offline PWA, layout `375px / 768px / 1440px`, đăng nhập & tải chứng chỉ PDF).
4. Nếu sau này muốn bật thu tiền Premium: tích hợp cổng thanh toán (VNPay/MoMo/Stripe), hoàn thiện webhook cập nhật bảng `entitlements`, rồi mới bật `PREMIUM_ENFORCED=true`.
5. Đối chiếu toàn bộ giấy phép trong `THIRD_PARTY.md` và `public/samples/LICENSES.md`.

## Rủi ro còn lại
- Chưa chạy kiểm tra tương tác bằng trình duyệt có micro/camera thật trong môi trường CLI; cần kiểm thử thực tế trên iPhone Safari & Android Chrome.
- `recitals` (buổi biểu diễn ảo) mới dừng ở schema DB; MediaPipe WASM/model và trộn đa bè browser cho `remote-ensemble` được giữ gọn để không làm phình dung lượng tải trang.



