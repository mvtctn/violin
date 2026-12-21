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

---

## Bảng tổng kết trung thực (cập nhật cuối đợt sửa 21/12)

| Mục | Tính năng | Trạng thái | Bằng chứng đã kiểm tra | Việc chủ dự án cần làm / Rủi ro |
|---|---|---|---|---|
| A1 | Chứng chỉ PDF tiếng Việt & song ngữ (`@pdf-lib/fontkit` + Be Vietnam Pro OFL) | Hoàn thành (đã test sinh PDF thật) | `qa/cert-test-1.pdf` (12.9 KB, "Nguyễn Thị Ánh Tuyết", size 36), `qa/cert-test-2.pdf` (15.3 KB, 43 ký tự, tự thu size 29), `%PDF-` | Mở thử 2 file PDF trong `qa/` bằng mắt hoặc tải từ `/awards` sau khi qua bài kiểm tra |
| A2 | Hòa tấu từ xa: kiểm tra sở hữu & unique index | Hoàn thành (đã deploy v2.5) | `0007_fixes.sql` (`ensemble_tracks_user_part_uq`), check `recordings.user_id`, max 8 bè, `ON CONFLICT DO UPDATE` | — |
| A3 | AI feedback: hoàn lượt khi lỗi & UUID check | Hoàn thành (đã deploy v2.5) | `refundUsage()` sàn 0 khi `!resp.ok`/`catch`, `zod` UUID trên `GET` | Đặt `ANTHROPIC_API_KEY` để bật AI thật |
| A4 | Cron nhắc lịch: GET/POST, dọn 404/410, max 200, timeout 5s | Hoàn thành (đã deploy v2.5) | Code & build PASS, deploy `#0bf2626` | Đặt `VAPID_*` + `CRON_SECRET` và gắn dịch vụ cron gọi `/api/cron/reminders` |
| A5 | Ẩn `invite_code` với học viên, UUID check `/api/scores`, mở `camera=(self)` | Hoàn thành (đã deploy v2.5) | Code & build PASS, `next.config.ts` cập nhật `Permissions-Policy` | — |
| B1 | Lớp học đầy đủ (nộp bài, tiến độ, timeline bình luận, chấm điểm, RBAC) | Hoàn thành (build PASS; chờ test E2E trình duyệt) | Commit `6d43032`, `0008_b1_classes.sql`, 4 API routes + `ClassDetailClient.tsx`, `tsc` & `next build` PASS | Thử thực tế với 2 tài khoản giáo viên/học viên trên `violin.vigebit.app/classes` |
| B2 | Camera tư thế MediaPipe thật (self-hosted wasm + task models) | Hoàn thành (build PASS; chờ test camera thật) | Commit `5a52309`, `public/mediapipe/` (`pose_landmarker_lite.task` 5.51 MB, `hand_landmarker.task` 7.46 MB), `sw.js` `violit-v5`, `tsc` & `next build` PASS | Thử trên laptop/điện thoại có camera trước & kiểm tra FPS |
| B3 | Hòa tấu từ xa (thu, lệch ms, trộn `OfflineAudioContext`, xuất WAV) | Hoàn thành (build PASS; chờ test trộn micro thật) | Commit `40d50ac`, `src/lib/audio/mix-wav.ts`, `RemoteEnsembleDetail.tsx`, `tsc` & `next build` PASS | Thử thu 2 bè có tai nghe & tải file WAV |
| B4 | Buổi biểu diễn ảo (`/recital/[code]`, `noindex`, bật/tắt chia sẻ) | Hoàn thành (build PASS; chờ test trình duyệt) | Commit `a829cc9`, `/api/recitals`, `RecitalPlayer.tsx`, `RecitalsManager.tsx`, `tsc` & `next build` PASS | Thử tạo link chia sẻ từ `/practice` và tắt chia sẻ |
| B5 | Bản nhạc tương tác & MusicXML (`<accidental>`) | Một phần (đã sửa thẻ dấu hóa; chưa mở thử bằng MuseScore) | Commit `2cfa12c`, thêm `<accidental>sharp/flat</accidental>` trong `src/lib/musicxml.ts` | Xuất `.musicxml` từ `/sheet` và mở thử bằng MuseScore |
| C | QA ảnh chụp 375/768/1440px & Lighthouse mobile | Chưa chạy trong CLI | Không có Chromium/Playwright/Lighthouse headless trong môi trường CLI | Mở kiểm tra trực quan 375/768/1440px (VI/EN) và chạy Lighthouse mobile trên site thật |

Kết thúc đợt sửa: 2026-12-21T06:36+07:00

---

## Trang chủ mới (v2.7 — bắt đầu: 2026-12-21T06:40+07:00)

### Đã triển khai
- **Thiết kế & Header (`PublicHeaderClient.tsx`, `PublicShell.tsx`, `globals.css`)**:
  - Phong cách nhạc viện hiện đại: nền vân gỗ mờ `.woodgrain-bg`, ánh đèn sân khấu radial gradient, dây đàn rung CSS `.string-vib` tôn trọng `prefers-reduced-motion`.
  - Header dính trên cùng có `backdrop-blur`, tự thu gọn khi cuộn, logo Violit, link neo (`#features`, `#curriculum`, `#repertoire`, `/pricing`, `#faq`), nút chuyển VI/EN, Đăng nhập / Bắt đầu, menu mobile mở rộng có `aria-expanded` hỗ trợ bàn phím.
  - Footer đầy đủ liên kết và ghi nguồn giấy phép (FluidR3_GM MIT, VSCO-2-CE CC0, OpenAIR CC-BY, Be Vietnam Pro & Playfair Display SIL OFL).
- **Trang chủ dạng mô-đun (`src/app/page.tsx` + `src/components/home/*`)**:
  - `src/app/page.tsx` là **Server Component**, giữ nguyên 1 thẻ `<h1>`, `generateMetadata`, `canonical`, `hreflang`, và 5 khối JSON-LD (`Organization`, `WebSite`, `SoftwareApplication` không có `aggregateRating`, `Course`, `FAQPage`).
  - Số liệu Hero (số cấp, số bài học, số bài nhạc) tính động từ `LEVELS`, `ALL_LESSONS`, `SONGS` — không gõ tay, không bịa đánh giá/số người dùng.
  - 11 khối nội dung: Hero (+ nút `HeroListenBtn` tải lười 8s), 4 bước học (`HowItWorks`), Demo 4 dây buông G-D-A-E (`OpenStringsDemo` tải lười), Lưới tính năng bento 4 nhóm (`FeatureBento` gắn nhãn `Beta` cho Camera tư thế & Bản nhạc tương tác, `Sắp ra mắt` cho AI nhận xét & Nhắc lịch Web Push), Giáo viên AI (`AiTeacherShowcase` ghi rõ `"Ví dụ / Sample"` và cam kết quyền riêng tư), Lộ trình 8 cấp (`CurriculumTimeline`), Kho bài nhạc cuộn ngang (`RepertoireCarousel` nghe thử lười ~10s), Dành cho giáo viên (`TeachersSection`), Bảng giá rút gọn (`PricingPreview` ghi rõ hiện mọi tính năng đều miễn phí), Hỏi đáp (`FaqSection`), CTA cuối (`FinalCta` + `HomePwaBtn`).
- **SEO / GEO (`src/lib/seo.tsx`, `src/app/opengraph-image.tsx`, `src/app/llms.txt/route.ts`, `src/app/llms-full.txt/route.ts`)**:
  - Cập nhật `DESC`, `TAGLINE`, `OG_TITLE`, `FAQ_VI`/`FAQ_EN` (thêm câu hỏi AI, camera, quyền riêng tư, drone, PWA offline, chứng chỉ QR).
  - Thêm `softwareAppJsonLd(lang)`.
  - Cập nhật `llms.txt`, `llms-full.txt` (số liệu động, nhãn Beta/Sắp ra mắt) và nội dung `opengraph-image.tsx`.
- **Sửa lỗi kiểu dữ liệu**: sửa `import type { Level } from "@/content/localize"` → `@/content/curriculum` trong `src/components/home/HomeSections.tsx`.

### Trung thực về kiểm tra
- **Đã kiểm tra trong CLI**:
  - `npx tsc --noEmit` & `npx next build` (chạy ngay sau mục này).
  - Kiểm tra HTTP thật sau deploy cho `/`, `/?lang=en`, `/llms.txt`, `/llms-full.txt`, `/opengraph-image` (mã 200, 1 `<h1>`, `SoftwareApplication` JSON-LD, `canonical`/`hreflang`, không chứa `violin-4ce741`, không tải eager `/samples/` hay `/mediapipe/` trong HTML ban đầu).
- **Chưa kiểm tra được trong CLI (cần kiểm tra trình duyệt thật)**:
  - Ảnh chụp toàn trang ở 375/768/1440px (VI/EN) trong `qa/home/` và điểm Lighthouse mobile (do môi trường CLI không cài sẵn Chromium/Playwright/Lighthouse headless).
  - Thử thao tác bàn phím (Tab walkthrough), nghe thử âm thanh khi bấm `HeroListenBtn` / `OpenStringsDemo` / `RepertoireCarousel`, và độ tương phản màu thực tế.
  - `opengraph-image.tsx` hiện vẫn render một bản chữ tiếng Việt mặc định (chưa tách ảnh OG động riêng theo query `?lang=en`).

---

## Trình phát Hòa tấu mới (v2.8 — 2026-12-21T06:47 → 06:55+07:00)

### Đã triển khai
- **Audio Engine (`src/lib/audio/engine.ts`)**:
  - Thêm `pause()`, `resume()`, `seek(sec)`, `setTempo(newBpm)` (giữ đúng vị trí ô nhịp/phách khi đổi tempo đang phát), `duration()`, `barAt(sec)`, `isPlaying()`, `isPaused()`, cùng `getMasterVolume()` / `setMasterVolume()`.
  - `play(..., startAtSec = 0)` dựng dòng thời gian thuần âm nhạc (đếm nhịp chỉ phát khi bắt đầu từ đầu `startAtSec === 0`, không phát khi tua); bỏ qua nốt trước `startAtSec` và chỉ phát phần còn lại nếu ≥ 80 ms.
  - Khi dừng/tua/tạm dừng, gọi `stop(now + 0.03)` cho cả synth và `smplr` Soundfont kết hợp fade gain 30 ms để tránh tiếng "bụp" và chồng tiếng.
- **Shared hook & tương thích ngược (`src/components/audio/usePlayAlong.ts`, `PlayAlong.tsx`)**:
  - Tách logic dùng chung vào `usePlayAlong`; `PlayAlong` (bao gồm chế độ `compact` trong bài học) giữ nguyên giao diện và chuyển hết chuỗi chữ sang khóa `dict.ts`.
  - Khi tua trong lúc chấm điểm micro, các nốt bị bỏ qua được đánh dấu `skipped` để không tính là sai.
- **Khuông nhạc tương tác (`src/components/MusicArt.tsx`)**:
  - Tách `computeStaffLayout`, `beatToStaffX`, `staffXToBeat`; vẽ con trỏ dọc mượt theo `playheadBeat`, số ô nhịp, bấm vào nốt/ô nhịp để tua trực tiếp.
- **Trình phát 1 màn hình (`EnsemblePlayer.tsx`, `EnsembleSeekBar.tsx`, `library.tsx`, `AppMain.tsx`)**:
  - `AppMain.tsx` đưa `/ensemble` vào khung `h-[100dvh]` (desktop) và `calc(100dvh - 57px - 56px - env(safe-area-inset-bottom))` (tablet/mobile) không thanh cuộn trang; không ảnh hưởng các trang khác.
  - Desktop `lg:grid-cols-[1fr_340px]`, tablet `md:grid-cols-[1fr_280px]`, mobile bottom sheet vuốt xuống để đóng.
  - Thanh tiến trình hỗ trợ Pointer Events kéo tua (thả tay mới gọi `seek`), tooltip ô nhịp · thời gian, vạch ô nhịp/câu nhạc, loading shimmer, `role="slider"` + `aria-valuetext`.
  - Nút điều khiển SVG đồng nhất (`src/components/art/Icons.tsx`): `⏮` (quá 3s quay về đầu bài), `⏯` (56px gold), `⏭`, `🔁` (`off → one → all`), `■`, tempo live + `↺`, micro, âm lượng tổng (slider dọc), popover `⚙` (nguồn âm, phòng vang, độ vang, metronome), popover `💡` (mẹo kỹ thuật), bảng phím tắt `?`.
  - Tự sang bài sau (khi có chấm điểm micro thì hiện điểm 4s kèm nút `"Ở lại bài này"`).
  - Phím tắt (`Space`, `←/→`, `Shift+←/→`, `L`, `M`, `/`, `?`), **Media Session API**, ghi nhớ `localStorage`, và đồng bộ URL `?song=<id>` bằng `router.replace`.
  - Bỏ hoàn toàn `scrollIntoView` trang và bỏ toàn bộ chuỗi `en ? "..." : "..."` viết cứng trong `/ensemble` và `components/audio/` (đủ khóa VI/EN trong `src/i18n/dict.ts`).

### Trung thực về kiểm tra
- **Đã kiểm tra trong CLI**:
  - `npx tsc --noEmit` & `npx next build` PASS sạch (exit code 0).
  - `git grep` xác nhận không còn `en ?` hoặc `scrollIntoView` trong `src/components/audio/` và `src/app/(app)/ensemble/`.
  - Kiểm tra HTTP live sau deploy (`/ensemble`, `/login`).
- **Chưa kiểm tra được trong CLI (cần trình duyệt thật)**:
  - Chụp ảnh 7 cỡ màn hình (`1920×1080`, `1440×900`, `1366×768`, `1024×768`, `768×1024`, `390×844`, `375×667`) vào `qa/ensemble/` và kiểm tra `scrollHeight <= innerHeight` thực tế (do không có Chromium/Playwright headless).
  - Thử 9 kịch bản âm thanh/micro/Media Session/bottom sheet cảm ứng trên thiết bị thật và nghe thử chất lượng chuyển đoạn khi tua liên tục.

---

## Hồ sơ, vai trò & khu quản trị giáo viên (v2.9 — 2026-12-21T06:59 → 07:05+07:00)

### Đã triển khai
- **CSDL (`database/migrations/0009_profiles_roles.sql`)**: idempotent, không `DROP`, không sửa migration cũ (`0001`–`0008`).
  - Mở rộng `profiles` (`role`, `onboarded`, `avatar_data` ≤ 60 KB, `bio`, `city`, `skill_level`, `goals`, `instrument_size`, `practice_reminder`, `locale`, `timezone`, `is_minor`, `public_profile`, `handle`, `show_certificates` kèm CHECK an toàn).
  - Bảng mới `teacher_profiles`, `class_announcements`, `class_events`, `class_attendance`, `class_audit`, `action_rate_limits`.
  - Mở rộng `classes` (`description`, `level_id`, `cover_color`, `max_students`, `join_mode`, `archived_at`, `schedule_note`, `co_teacher_code`), `class_members` (`status`, `nickname`, `member_role` cho `co_teacher`), `assignments` (`instructions`, `max_attempts`, `target_user_ids`), `submissions` (rubric 4×0–25, `feedback_note`, `graded_at`, `attempt_count`, `anonymous_label`).
- **Helpers (`src/lib/invite.ts`, `src/lib/class-auth.ts`, `src/lib/progress.ts`)**:
  - Mã mời 6 ký tự dễ đọc (loại bỏ `0/O`, `1/I`), avatar phẳng theo `BRAND.md`, `getClassAccess`, `logClassAudit`, `checkRateLimit` (tối đa 10 lần join/giờ, 5 lần tạo lớp/ngày, 20 lớp hoạt động/giáo viên), `buildCsv` có UTF-8 BOM & chống formula injection.
- **Đăng nhập / nhập môn & hồ sơ công khai**:
  - `/welcome` (`WelcomeWizard.tsx`): 4 bước (chọn vai trò, thông tin cơ bản + nén avatar WebP 256px ≤ 60 KB + cờ `is_minor` dưới 16 tuổi, mục tiêu/cỡ đàn hoặc hồ sơ giáo viên + tạo lớp đầu tiên, hoàn tất).
  - `/u/[handle]`: chỉ mở khi `public_profile = true` và `is_minor = false` (`noindex`), không lộ email.
  - `leaderboard/page.tsx`: thêm điều kiện `AND NOT p.is_minor` và loại sentinel `__deleted_user__`.
- **Trang `/profile` làm lại 6 tab**:
  - Hồ sơ (avatar, thống kê thật, heatmap 12 tuần phẳng), Lớp của tôi (nút rời lớp), Hồ sơ giáo viên, Cài đặt (bao gồm chuyển đổi vai trò có chặn nếu còn lớp hoạt động), Quyền riêng tư (tài khoản dưới 16 tuổi khóa chặt), Dữ liệu (tải JSON của riêng mình + xoá tài khoản trong 1 transaction yêu cầu gõ `XOÁ`/`DELETE`, ẩn danh bài nộp thành `"Học viên đã rời"` qua sentinel `__deleted_user__`).
- **API & Giao diện quản trị giáo viên (`/teach`, `/teach/[classId]`)**:
  - API: `/api/teach/overview`, `/api/teach/classes`, `/api/teach/classes/[classId]` (GET/PATCH đủ 9 nhóm thao tác), `/api/teach/classes/[classId]/csv`, `/api/classes/join`, `/api/classes/[classId]/leave`.
  - Cập nhật `/api/classes/submissions/[submissionId]/audio` cho phép `co_teacher` trong lớp nghe bài nộp (người ngoài vẫn `403`).
  - Giao diện `/teach` & `/teach/[classId]` đầy đủ 9 tab: Tổng quan, Học viên (duyệt/từ chối/gỡ/đặt biệt danh), Bài tập (tạo/xoá/nhân bản), Chấm bài (rubric 4×0–25 + nút Bài tiếp theo), Sổ điểm (+ CSV UTF-8 BOM không email), Lịch & Điểm danh, Thông báo, Cài đặt (đổi/thu hồi mã mời, lưu trữ/khôi phục, mã đồng giảng dạy), Nhật ký.
  - `/join/[code]`: xem trước lớp, hiện rõ thông báo quyền riêng tư (không lộ email).
  - `Nav.tsx` + `(app)/layout.tsx`: thêm nhóm `"Dạy học"` (kèm số bài chờ chấm) cho giáo viên, avatar & huy hiệu vai trò `Học viên`/`Giáo viên`.
- **Song ngữ VI/EN**: bổ sung đầy đủ khóa `nav.*`, `ob.*`, `pf.*`, `jn.*`, `tc.*` trong `src/i18n/dict.ts`.

### Trung thực về kiểm tra
- **Đã kiểm tra trong CLI**:
  - `npx tsc --noEmit` & `npx next build` PASS sạch (exit code 0).
  - Vigebit deploy chạy SQL preflight + thực thi idempotent `0009_profiles_roles.sql` trên DB thật.
  - Kiểm tra HTTP live sau deploy cho `/`, `/pricing`, `/join/XXXXXX`, `/teach` (chưa đăng nhập redirect `307 /login`), `/api/teach/overview` (unauth `401`).
- **Chưa kiểm tra được trong CLI**:
  - Gói `@electric-sql/pglite` không cài sẵn trong `node_modules`, nên chưa chạy tự động test 4 tài khoản giả trên PGlite (cần chạy thủ công hoặc cài PGlite để kiểm thử E2E 4 tài khoản). Đã rà soát kỹ từng điều kiện RBAC server-side (`getClassAccess`, `role === 'teacher'`, `c.teacher_id`, `s.user_id`).
  - Chưa chụp ảnh màn hình `qa/roles/` (375/1440px, VI/EN) do môi trường CLI không có Chromium/Playwright headless.

---

## Thương hiệu & logo Violit mới (brand — 2026-12-21T07:08 → 07:11+07:00)

### Đã triển khai
- **Một nguồn hình duy nhất (`src/lib/brand.ts`)**: chép nguyên bản hình học và bảng màu từ `design/brand/build.mjs` (`COLORS`, `TAGLINES`, `MARK_PATHS`, `markSvg`, `appIconSvg`, `faviconSvg`, `wordmarkSvg`, `lockupHorizontalSvg`, `lockupHeaderSvg`, `lockupStackedSvg`).
- **Component logo (`src/components/art/ViolitLogo.tsx`)**:
  - `ViolitMark` (`tone: dark | light | mono-night | mono-cream`), `ViolitWordmark` (dựng bằng SVG path Didone, không dùng font, không tô gradient `"lit"`), `ViolitLockup` (`variant: header | horizontal | stacked`, `onLight`), đều có `role="img"` và `aria-label="Violit"`.
- **Thay logo toàn site**:
  - `PublicHeaderClient.tsx` & `Nav.tsx` desktop: `ViolitLockup variant="header"` (36–40px).
  - `Nav.tsx` mobile: `ViolitMark` gọn.
  - `PublicShell.tsx` footer: `ViolitLockup variant="horizontal"` có `VIOLIN ACADEMY`.
  - `login/page.tsx`: `ViolitLockup variant="stacked"`.
  - `PwaRegister.tsx`: `ViolitMark` mới.
- **Icon, PWA & OG**:
  - `src/app/icon.svg`: khớp byte-for-byte với `design/brand/violit-favicon.svg`.
  - `src/app/icons/[size]/route.tsx`: hỗ trợ `16, 32, 48, 64, 180, 192, 512` (`≥ 64` dùng `appIconSvg`, `< 64` dùng `faviconSvg`, hỗ trợ `?maskable=1`).
  - `src/app/manifest.ts`: đủ `purpose: "any"` và `"maskable"`, `theme_color` / `background_color` = `#171020`.
  - `src/app/layout.tsx`: `themeColor: "#171020"`, `icons` (SVG + PNG 32/192 + Apple 180).
  - `public/sw.js`: tăng `VERSION = "violit-v6"`.
  - `src/app/opengraph-image.tsx`: nền `#171020` phẳng, lockup dọc ở giữa, tagline VI/EN động theo ngôn ngữ, không gradient.
- **Chứng chỉ PDF (`src/lib/certificate-pdf.ts`)**: nền `#171020` & màu phẳng theo `BRAND.md`; nhúng trực tiếp path SVG biểu tượng & wordmark `VIOLIT` bằng `pdf-lib` `drawSvgPath` (+ chữ `O` khoét lỗ sắc nét).
- **Bảng màu phẳng (`src/app/globals.css`)**: cập nhật `@theme` (`--color-gold: #CFA55B`, `--color-gold-deep: #9C7432`, `--color-gold-light: #EED9A4`, `--color-night: #171020`, `--color-ink: #0D0912`, `--color-plum: #2A1B37`, `--color-cream: #F6EDDF`, `--color-rose: #C55D8A`, `--color-teal: #5FB3A1`); chuyển `.btn-gold` và `.text-gradient` sang màu phẳng.
- **Trang `/brand`** (`noindex`, không đưa vào sitemap): hiển thị `BRAND.md`, các biến thể logo trên nền tối & sáng, bảng màu và nút tải 14 file SVG từ `public/brand/`.
- **Dọn dẹp**: `git grep "M126 138" src/ public/` trả về 0 kết quả.

### Trung thực về kiểm tra
- **Đã kiểm tra trong CLI**:
  - `node design/brand/build.mjs` sinh đủ 14 SVG, `src/app/icon.svg` khớp byte-for-byte với `design/brand/violit-favicon.svg`.
  - `git grep "M126 138"` → 0 kết quả.
  - `npx tsc --noEmit` & `npx next build` PASS sạch (exit code 0).
  - Kiểm tra HTTP live sau deploy: `/icon.svg`, `/icons/512`, `/icons/192?maskable=1`, `/icons/180`, `/opengraph-image`, `/brand` đều trả `200`.
- **Chưa kiểm tra được trong CLI**:
  - Chụp ảnh `qa/brand/` (header 375/768/1440px, tab favicon, icon PWA Android/iOS, OG VI/EN, PDF chứng chỉ) do môi trường CLI không có Chromium/Playwright headless.

---

## v3.0: Sửa lỗi bảo mật A1–A8, Xác minh giáo viên & Đồng ý phụ huynh (2026-12-21T07:16 → 07:22+07:00)

### Phần A — Sửa lỗi bảo mật & schema (`v2.9.1` gộp trong `v3.0`)
- **A1. Xoá tài khoản (`src/lib/delete-account.ts` + `api/profile/delete/route.ts`)**:
  - Xóa `recording_feedback` theo cả `user_id` lẫn `recording_id`.
  - Lớp trống sắp xoá: xóa `class_attendance`, `class_events`, `class_announcements`, `class_audit` trước khi xóa `classes`; nếu còn `assignments` hoặc `class_members` thì chuyển `teacher_id = '__deleted_user__'` và `archived_at = now()`.
  - `ensemble_projects`: nếu không có bè của người khác thì xóa `ensemble_tracks` + project; nếu có thì chuyển `owner_id = '__deleted_user__'`.
  - Toàn bộ các bảng cá nhân được xóa/ẩn danh trong 1 transaction: `submissions`, `comments`, `class_attendance`, `class_members`, `class_announcements`, `class_audit`, `push_subscriptions`, `recording_feedback`, `recitals`, `ensemble_tracks`, `ensemble_projects`, `recordings`, `user_scores`, `skill_stats`, `ai_usage`, `schedules`, `practice_sessions`, `lesson_progress`, `test_attempts`, `achievements`, `certificates`, `entitlements`, `action_rate_limits`, `teacher_profiles`, `teacher_verifications`, `admin_audit`, `parental_consents`, `classes`, `profiles`.
- **A2. Xuất dữ liệu (`api/profile/export/route.ts`)**: sửa đúng tên cột schema thật (`schedules`: `weekday`, `time_of_day`; `recordings`: `lesson_id`, `duration_ms`, bỏ `data`; `skill_stats`: `attempts`, `next_review_date`).
- **A3. Khóa khu giáo viên**: bỏ `action: "create"` trong `/api/classes`; `teach/classes/[classId]` (GET/PATCH) và `csv` kiểm tra `profiles.role = 'teacher'` + `getClassAccess`; hạ vai trò xuống `student` tự động chuyển các vai trò `co_teacher` về `status = 'left'`.
- **A4. Trạng thái thành viên & nộp bài**: thêm `cm.status = 'active'` ở mọi truy vấn lớp; kiểm tra `target_user_ids`, lớp chưa lưu trữ, `attempt_count < max_attempts`; nộp lại reset `grade`, rubric, `feedback_note`, `graded_at` về `NULL` và tăng `attempt_count`; chặn `removed` khi tham gia lại (kể cả mã đồng giảng dạy); `leave` chỉ ghi audit khi thực sự là thành viên `active`.
- **A5. Buổi biểu diễn ảo (`api/recitals/route.ts`)**: mặc định `is_public = false`.
- **A6. Thao tác giáo viên**: `remindStudent`, `setAttendance`, `approveMember` kiểm tra dòng `class_members` tồn tại & đúng trạng thái (404 nếu không); `approveMember` kiểm tra sĩ số và chặn học viên dưới 16 tuổi với giáo viên chưa xác minh; `remindStudent` giới hạn 3 lần/ngày/học viên, tiền tố tên lớp, ≤ 140 ký tự; ẩn `co_teacher_code` với đồng giảng dạy; `GET /api/classes/join` giới hạn 30 lần/giờ theo IP.
- **A7. Bảng xếp hạng**: lọc `WHERE user_id <> '__deleted_user__' AND NOT is_minor` ở cả bảng chính, tổng số người và CTE xếp hạng cá nhân.
- **A8. Giao diện**: header công khai `< 400px` rút gọn `"Bắt đầu"` / `"Start"` với `whitespace-nowrap`; thêm `font-variant-numeric: lining-nums tabular-nums` cho `.font-display, h1, h2, h3`; `/join/[code]` không hiển thị mã như tên lớp khi không tìm thấy.

### Phần B — Xác minh giáo viên
- **CSDL (`database/migrations/0010_v3_verify_consent.sql`)**: thêm `profiles.is_admin`, `profiles.guardian_status`, bảng `teacher_verifications`, `admin_audit`, `parental_consents` (idempotent).
- **Gửi hồ sơ (`api/teacher/verify/route.ts`)**: giới hạn 7 ngày giữa hai lần gửi, nhắc không tải CMND/CCCD; gắn form trong tab `"Hồ sơ giáo viên"`.
- **Quản trị (`/admin/teachers` + `api/admin/teachers/route.ts`)**: kiểm tra `is_admin` ở server (người khác nhận `404`), duyệt/từ chối/thu hồi (bắt buộc lý do khi từ chối/thu hồi), đồng bộ `teacher_profiles.verified`, ghi `admin_audit`, gửi thông báo đẩy.
- **Huy hiệu & giới hạn**: hiện `"✓ Giáo viên đã xác minh"` hoặc `"Giáo viên (chưa xác minh)"` + lời nhắc trên `/join/[code]`. Chưa xác minh tối đa 3 lớp × 15 học viên và không nhận học viên dưới 16 tuổi.

### Phần C — Học viên dưới 16 tuổi & đồng ý phụ huynh
- **Văn bản nháp (`src/content/legal/parental-consent.ts`)**: song ngữ VI/EN (phiên bản `2026-12-v1`), ghi rõ là bản nháp cần rà soát pháp lý Nghị định 13/2023/NĐ-CP.
- **Mailer (`src/lib/mailer.ts`)**: hỗ trợ `resend` / `postmark` qua `MAIL_PROVIDER`, `MAIL_API_KEY`, `MAIL_FROM`. Thiếu biến ở production tự tắt an toàn; ở dev in link ra console.
- **Luồng đồng ý (`/api/consent/request`, `/api/consent/[token]`, `/consent/[token]`, `/api/guardian/[token]`, `/guardian/[token]`)**: token 32 byte lưu SHA-256 hash, hết hạn 7 ngày, dùng 1 lần; chỉ giữ hash email + hint `pa***@...`; giới hạn gửi lại 3 lần/ngày.
- **Chặn hành động khi chưa đồng ý**: học viên dưới 16 tuổi chưa `granted` bị `403` khi ghi âm (`api/recordings`), gửi AI (`api/ai/feedback`), tham gia lớp (`api/classes/join`, `api/classes`), nộp bài (`api/classes/submissions`).
- **Phía giáo viên (`TeachClassClient.tsx`)**: chỉ hiện nhãn `"Dưới 16 tuổi"`, không hiện thông tin phụ huynh.

### Việc chủ dự án cần làm sau deploy v3.0
1. **Tự cấp quyền Admin** qua công cụ CSDL của Vigebit (không tự cấp trong code):
   ```sql
   UPDATE profiles SET is_admin = true WHERE user_id = '<user_id của chủ dự án>';
   ```
2. **Thiết lập gửi email giao dịch** (để gửi thư đồng ý phụ huynh thật):
   - Chọn nhà cung cấp (`resend` hoặc `postmark`), xác minh tên miền gửi thư.
   - Đặt 3 biến môi trường trên Vigebit: `MAIL_PROVIDER`, `MAIL_API_KEY`, `MAIL_FROM`.
3. **Rà soát pháp lý** nội dung `src/content/legal/parental-consent.ts` theo Nghị định 13/2023/NĐ-CP.

### Trung thực về kiểm tra
- **Đã kiểm tra trong CLI**: `npx tsc --noEmit` & `npx next build` PASS sạch (exit code 0), Vigebit SQL preflight + deploy, kiểm tra HTTP live các endpoint `/`, `/admin/teachers`, `/api/admin/teachers`, `/consent/...`, `/guardian/...`, `/api/consent/...`, `/join/INVALID`.
- **Chưa kiểm tra được trong CLI**: chưa cài `@electric-sql/pglite` hay Playwright Chromium trong môi trường CLI nên chưa chạy tự động test 6 tài khoản PGlite và chưa chụp ảnh `qa/v3/`.

---

## v3.1: Khu quản trị Admin đầy đủ (`/admin` — 2026-12-21T07:23 → 07:28+07:00)

### Đã triển khai
- **CSDL (`database/migrations/0011_v31_admin.sql`)**: idempotent, không `DROP`.
  - Mở rộng `profiles` (`admin_role`: `owner | admin | support | finance`, `suspended_at`, `suspended_reason`, đồng bộ `is_admin = true` sang `owner` mà không tự cấp quyền cho ai mới).
  - Bảng mới: `app_settings`, `service_providers`, `secrets` (AES-256-GCM), `plans`, `plan_price_history`, `coupons`, `content_reports`, `site_banners`, `broadcasts` (kèm dữ liệu seed `free`/`premium` và 4 provider mặc định).
- **Bảo mật admin (`src/lib/admin-auth.ts`, `src/lib/auth.ts`, `src/lib/secrets.ts`, `src/lib/flags.ts`)**:
  - `requireAdminPage` & `requireAdminApi`: trả **404** (giấu sự tồn tại) khi chưa đăng nhập hoặc không đủ quyền.
  - Chống CSRF: mọi request ghi bắt buộc `Origin` cùng host + header `x-violit-admin: 1`.
  - Phiên đăng nhập mới (`issuedAt` < 15 phút) bắt buộc cho thao tác nhạy cảm (`secrets`, đổi `admin_role`, `suspend`, `deleteUser`, đổi giá, `PREMIUM_ENFORCED`, gửi broadcast).
  - `admin_audit`: chỉ thêm (append-only), tự che bí mật và hash IP.
  - `src/lib/secrets.ts`: mã hoá AES-256-GCM với khóa chủ `APP_SECRETS_KEY` (32 byte base64). Đã pass 3 unit test: round-trip, sai khóa chủ bị từ chối, sửa ciphertext bị phát hiện qua tag.
  - `src/lib/flags.ts`: cache 30s, rollout theo hash `user_id` & scope (`all | teachers | verified`), hỗ trợ chế độ bảo trì.
- **API & Giao diện `/admin`**:
  - Layout riêng `src/app/admin/layout.tsx` (`noindex`, `sw.js` `violit-v7` bỏ qua `/admin` và `/api/admin`, sidebar lọc theo quyền, nhãn `PRODUCTION`/`DEV`).
  - 10 trang & API tương ứng: `/admin` (Tổng quan + phễu + biểu đồ 30 ngày + sức khoẻ bảng DB), `/admin/users` (che email, nút Hiện có ghi audit, khoá/mở, đổi role, chặn gỡ `owner` cuối cùng), `/admin/teachers`, `/admin/reports` (xử lý báo cáo + quản lý lớp), `/admin/broadcasts` (banner + push lô 200, loại trẻ em khỏi email), `/admin/services`, `/admin/flags` (`PREMIUM_ENFORCED` khóa khi chưa kết nối cổng thanh toán), `/admin/secrets` (chỉ `owner`, tạo cặp VAPID mới), `/admin/plans` (lịch sử đổi giá + mã giảm giá; `/pricing` đọc DB cache 60s), `/admin/audit` (CSV chỉ `owner`).
  - API báo cáo người dùng: `POST /api/reports`.

### Bảng phân quyền RBAC đã áp dụng trong `src/lib/admin-auth.ts`
| Quyền | owner | admin | support | finance | user thường |
|---|---|---|---|---|---|
| `/admin` tổng quan & audit read | ✓ | ✓ | ✓ | ✓ | 404 |
| Người dùng (đọc) | ✓ | ✓ | ✓ | 404 | 404 |
| Người dùng (sửa/khoá/xoá) | ✓ | ✓ | 404 | 404 | 404 |
| Duyệt giáo viên & xử lý báo cáo | ✓ | ✓ | ✓ | 404 | 404 |
| Dịch vụ, cờ, banner, broadcast | ✓ | ✓ | 404 | 404 | 404 |
| Gói, giá & mã giảm giá | ✓ | ✓ | 404 | ✓ | 404 |
| API key (`secrets`), `admin_role`, CSV audit | ✓ | 404 | 404 | 404 | 404 |

### Việc chủ dự án cần làm sau deploy v3.1
1. **Tự gán quyền `owner` bằng SQL** trên công cụ CSDL Vigebit:
   ```sql
   UPDATE profiles SET admin_role = 'owner', is_admin = true WHERE user_id = '<user_id của chủ dự án>';
   ```
2. **Tạo & đặt khóa chủ `APP_SECRETS_KEY`** (32 byte base64) trên Vigebit:
   ```bash
   openssl rand -base64 32
   ```
3. **Nhập API key** (`ANTHROPIC_API_KEY`, `MAIL_API_KEY`, hoặc tạo cặp VAPID) qua `/admin/secrets`.
4. **Cấu hình nhà cung cấp email** (`resend` hoặc `postmark`) và xác minh tên miền gửi thư.

### Trung thực về kiểm tra
- **Đã kiểm tra trong CLI**: 3 test AES-256-GCM PASS, `npx next typegen && npx tsc --noEmit && npx next build` PASS (97 routes, exit 0), kiểm tra HTTP live stealth `404` trên `/admin/*` và `/api/admin/*`.
- **Chưa kiểm tra được trong CLI**: chưa cài `@electric-sql/pglite` hay Playwright Chromium nên chưa chạy tự động test đa vai trò trên PGlite và chưa chụp ảnh `qa/admin/`.

---

## v3.0.1: Quy trình nộp đơn & duyệt giáo viên (2026-12-21T07:29 → 07:34+07:00)

### Thay đổi mô hình quyền giáo viên
- Mọi tài khoản mới bắt đầu là **Học viên** (`teacher_status = 'none'`).
- Bỏ hẳn việc tự chọn `role = 'teacher'` (v2.9) và bỏ hẳn bậc **"giáo viên chưa xác minh" (3 lớp / 15 học viên)** (v3.0 Phần B).
- Chỉ khi Admin duyệt (`teacher_status = 'approved'`) mới mở khu `/teach`, tạo lớp, chấm bài, đồng giảng dạy, hoặc nghe audio/bình luận dưới tư cách giáo viên.

### Đã triển khai
- **CSDL (`database/migrations/0012_teacher_applications.sql`)**: idempotent, không `DROP`.
  - Thêm `profiles.teacher_status` (`none | pending | approved | rejected | revoked | suspended`) và `profiles.teacher_grace_until`.
  - Bảng `teacher_applications` (unique partial index tối đa 1 đơn mở `draft | submitted | needs_info` mỗi người).
  - Bảng `teacher_application_files` (≤ 2 MB/file, tối đa 3 file/đơn, loại `certificate | degree | workplace | other`).
  - Di trú dữ liệu an toàn: chép `teacher_verifications` cũ sang `teacher_applications`; giáo viên cũ có ≥ 1 học viên active được chuyển sang `pending` + **gia hạn 14 ngày** (`teacher_grace_until`); giáo viên cũ không có học viên hạ về `student`/`none`.
- **Guards phía server (`src/lib/class-auth.ts`)**:
  - Thêm `isApprovedTeacher(userId)` (chấp nhận `approved` hoặc `pending` trong hạn gia hạn 14 ngày, và không bị khoá) và `requireApprovedTeacher(userId)` (`403 { error: "teacher_not_approved" }`).
  - Cập nhật `getClassAccess` thêm cờ `readOnly` (khi lớp lưu trữ hoặc chủ lớp bị thu hồi/tạm khoá) và tước quyền staff ngay khi bị thu hồi/khoá.
  - Thêm `detectEvidenceMime(buf)` kiểm tra **magic bytes** thật ở server (`%PDF`, JPEG, PNG, WebP).
- **Khoá toàn bộ endpoint cũ & mới**:
  - `PATCH /api/profile`: bỏ tự nâng quyền `role: "teacher"`; chỉ còn `stopTeaching` (hạ về `student`/`none` khi không còn lớp hoạt động và đặt `co_teacher` về `left`); chỉ cho sửa `teacherProfile` khi `teacher_status === 'approved'`.
  - `/api/teach/overview`, `/api/teach/classes`, `/api/teach/classes/[classId]`, `/api/teach/classes/[classId]/csv`: bắt buộc `requireApprovedTeacher`; bỏ giới hạn 3 lớp / 15 học viên; chặn thao tác ghi khi `readOnly` (trừ `archive`/`restore`).
  - `/api/classes/join` & `/api/classes`: kiểm tra chủ lớp `isApprovedTeacher`; nhánh `asCoTeacher` bắt buộc `requireApprovedTeacher` (không tự nâng học viên thành giáo viên).
  - `/api/classes/submissions` & `audio` & `comments`: chặn nộp mới vào lớp `readOnly`, chặn giáo viên bị thu hồi nghe/bình luận.
  - `POST /api/teacher/verify`: trả `410 Gone` (`deprecated_use_teach_apply`).
  - `src/lib/delete-account.ts`: xóa `teacher_application_files`, `teacher_applications` và ẩn danh `reviewer_id = '__deleted_user__'`.
- **Đơn đăng ký giáo viên & trải nghiệm người nộp**:
  - Quy tắc ứng xử bản nháp VI/EN: `src/content/legal/teacher-code.ts` (`TEACHER_CODE_VERSION = "2026-12-v1"`).
  - API: `GET/POST /api/teach/apply` (`saveDraft`, `submit`, `withdraw`, Zod client+server, kiểm tra `onboarded`, `!is_minor`, không bị khoá, cooldown 7 ngày sau từ chối, tối đa 3 lần nộp/30 ngày, bắt buộc ≥ 1 link video hoặc ≥ 1 file minh chứng, báo push cho admin) & `POST/DELETE /api/teach/apply/files` (kiểm tra magic bytes).
  - Giao diện 6 bước `TeacherApplyWizard.tsx` (`/teach/apply`, tự lưu nháp, cảnh báo **"KHÔNG tải lên CMND/CCCD"**).
  - `/teach` (`TeachDashboardClient.tsx`): hiện màn hình trạng thái (`none`, `draft`, `submitted` kèm nút rút đơn, `needs_info`, `rejected`, `revoked`/`suspended`) khi chưa duyệt; hiện banner gia hạn 14 ngày nếu trong grace period.
  - `WelcomeWizard.tsx`: đổi nhãn sang **"Tôi muốn dạy trên Violit"**, chuyển tới `/teach/apply` sau onboarding.
  - `Nav.tsx` + `(app)/layout.tsx` + `profile/form.tsx`: chỉ hiện nhóm **"Dạy học"** khi `canTeach`; chưa duyệt thì hiện mục **"Đăng ký giáo viên"** kèm badge chờ duyệt dưới nhóm **"Tôi"**.
- **Trang Admin duyệt (`/admin/teachers`)**:
  - Route phục vụ file minh chứng riêng tư `GET /api/admin/teachers/files/[fileId]` (kiểm tra `requireAdminApi("teachers:review")` → stealth `404`, header `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`).
  - Nâng cấp `GET/PATCH /api/admin/teachers` và `AdminTeachersClient.tsx`: lọc theo trạng thái, thống kê chờ duyệt / quá hạn `> 3 ngày`, xem file minh chứng inline, checklist nội bộ `admin_notes`, quyết định `approved | needs_info | rejected | revoked | suspended`, ghi `admin_audit`, gửi push notification.

### Việc chủ dự án cần làm sau deploy v3.0.1
1. Sau khi tự gán `admin_role = 'owner'` trên DB Vigebit, mở `/admin/teachers` để tự duyệt đơn giáo viên (nếu chủ dự án muốn dạy học).
2. Nhờ luật sư rà soát bản nháp `src/content/legal/teacher-code.ts` và `src/content/legal/parental-consent.ts`.

### Trung thực về kiểm tra
- **Đã kiểm tra trong CLI**:
  - Unit test `detectEvidenceMime`: fake `.exe` đổi đuôi `.pdf` → `null`; `%PDF`/PNG/JPEG/WebP thật → nhận đúng MIME.
  - `git grep` xác nhận không còn gọi `/api/teacher/verify`, `teacher_unverified_for_minor` hay `role: "teacher"` tự gán trong `src/`.
  - `npx next typegen && npx tsc --noEmit && npx next build` PASS (101 routes, exit code 0).
- **Chưa kiểm tra được trong CLI**: chưa cài `@electric-sql/pglite` hay Playwright Chromium nên chưa chạy tự động test đa tài khoản trên PGlite (giáo viên bị thu hồi, học viên nâng quyền, file giả mạo qua form) và chưa chụp ảnh màn hình UI.

---

## v3.2.1: Nạp Resend API Key qua trang Admin (không dùng env — 2026-12-21T07:41 → 07:46+07:00)

### Thay đổi quy tắc & bảo mật
- Bỏ hoàn toàn việc đọc `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_REPLY_TO`, `RESEND_WEBHOOK_SECRET`, `MAIL_API_KEY`, `MAIL_PROVIDER` từ biến môi trường. `git grep` xác nhận **0** kết quả `process.env.(RESEND_|MAIL_)` trong `src/`.
- Nguồn duy nhất: bảng `secrets` (mã hoá AES-256-GCM bằng biến môi trường duy nhất `APP_SECRETS_KEY`) và `service_providers.config`.
- Không bao giờ trả key đầy đủ về trình duyệt; chỉ hiện `re_••••<last4>` và `whsec_••••<last4>`. Không ghi key vào log hay `admin_audit`.
- Chỉ vai trò `owner` có phiên đăng nhập mới (< 15 phút) + kiểm tra CSRF mới được sửa; `admin` và `support` chỉ xem trạng thái; `finance` và người thường nhận `404`.

### Đã triển khai
- **CSDL (`database/migrations/0013_v32_email.sql`)**: idempotent, không `DROP`.
  - Bảng `email_log` (chỉ lưu SHA-256 hash + hint che địa chỉ, không lưu email gốc), `email_suppressions`, `email_webhook_events` (dedupe theo `svix_id`).
  - Cập nhật dòng email mặc định trong `service_providers` thành `Resend` / `secret_ref = 'resend_api_key'`.
- **Helpers (`src/lib/secrets-db.ts`, `src/lib/mailer.ts`)**:
  - `getSecret`, `setSecret`, `revokeSecret` xử lý êm khi thiếu/sai `APP_SECRETS_KEY` hoặc khi giải mã lỗi (`decrypt_failed`), không gây lỗi `500`.
  - `getMailConfig()`: đọc từ `secrets` + `service_providers`, cache 60s, tự xóa cache qua `invalidateMailConfigCache()`. Trả `null` nếu thiếu key, domain chưa xác minh hoặc công tắc tắt.
  - `sendMail()`: kiểm tra `email_suppressions`; thiếu cấu hình thì ghi `email_log.status = 'suppressed'`, `error_code = 'not_configured'` (dev dùng console log); lỗi **401/403** hoặc **422** từ Resend tự tắt gửi email, ghi `admin_audit` (`__system__`) và gửi cảnh báo push/in-app cho `owner`.
  - `verifySvixSignature()`: HMAC-SHA256 + `timingSafeEqual` (chống sai lệch thời gian > 5 phút).
- **API & Webhook**:
  - `GET/POST /api/admin/services/email`: toàn bộ luồng 4 bước (lưu & probe chỉ đọc `GET /domains` để phân loại `full` vs `send_only`, xóa key cần gõ `"RESEND"`, lưu/kiểm tra/thêm/verify domain, người gửi, gửi thử CHỈ tới email của chính owner, bật công tắc chỉ khi cả 4 bước ✓, lưu/xóa webhook secret, gỡ danh sách chặn).
  - `POST /api/webhooks/resend`: đọc `resend_webhook_secret` từ `secrets` (thiếu → `404`), xác thực Svix, dedupe, cập nhật `email_log` và tự thêm `bounce`/`complaint` vào `email_suppressions`.
  - `PATCH /api/admin/services`: chặn bật email ngoài wizard 4 bước; `ALLOWED_SECRETS` bỏ `MAIL_API_KEY` cũ.
- **Giao diện (`/admin/services/email`)**:
  - `AdminEmailClient.tsx` + link trong `AdminNav.tsx` (`owner`, `admin`, `support`) và thẻ Email trên `/admin/services`.
  - Thẻ cảnh báo khóa chủ kèm lệnh PowerShell tạo khóa & `vgit env set APP_SECRETS_KEY ...`.
  - Trình hướng dẫn 4 bước có badge ✓/✗, bảng DNS có nút sao chép, URL webhook có nút sao chép, thống kê 7/30 ngày, tab Nhật ký gửi & Danh sách chặn.

### Việc chủ dự án cần làm để bật gửi email thật
1. Tạo và đặt biến môi trường `APP_SECRETS_KEY` (32 byte base64) trên Vigebit Dashboard rồi khởi động lại app.
2. Đăng nhập quyền `owner`, mở **`/admin/services/email`**:
   - Bước 1: dán API key Resend (`re_...`) → "Lưu và kiểm tra".
   - Bước 2: nhập domain gửi thư (vd `mail.violit.app`), kiểm tra hoặc thêm vào Resend, cập nhật bản ghi DNS tại nhà cung cấp tên miền, rồi bấm xác minh (hoặc đánh dấu thủ công nếu dùng key chỉ gửi).
   - Bước 3: lưu tên người gửi & địa chỉ `no-reply@...`.
   - Bước 4: bấm "Gửi email thử" tới chính email owner, sau đó bật **"Bật gửi email"**.
3. (Tuỳ chọn) Trên Resend Dashboard, thêm webhook URL `https://violin.vigebit.app/api/webhooks/resend` (4 sự kiện: `email.sent`, `email.delivered`, `email.bounced`, `email.complained`) và dán `whsec_...` vào trang admin.

### Trung thực về kiểm tra
- **Đã kiểm tra trong CLI**:
  - `Select-String` xác nhận 0 chỗ đọc `process.env.(RESEND_|MAIL_)` trong `src/`.
  - Unit test AES-256-GCM (round-trip, sai khóa chủ, sửa ciphertext), Svix HMAC-SHA256, masked key format đều PASS.
  - Dry-run `0013_v32_email.sql` trong transaction `ROLLBACK` trên DB Vigebit thật PASS (`31 ms`).
  - `npx next typegen && npx tsc --noEmit && npx next build` (xem kết quả ngay dưới).
- **Chưa kiểm tra được trong CLI**: chưa cài `@electric-sql/pglite` hay Playwright Chromium nên chưa chạy test tích hợp với `fetch` Resend giả lập end-to-end trong DB và chưa chụp ảnh `qa/email-admin/` ở 1440/375px.

---

## v3.3: Phòng tập mới (`/practice` — 2026-12-21T07:49 → 07:54+07:00)

### Đã triển khai
- **CSDL (`database/migrations/0014_v33_practice.sql`)**: thêm `recordings.song_id` (idempotent, không `DROP`). Dry-run trên DB Vigebit PASS (`20 ms`).
- **API bản ghi (`/api/recordings`, `/api/recordings/[id]`)**:
  - `GET /api/recordings` trả kèm `recital_id`, `share_code`, `recital_active`, điểm `recording_feedback` mới nhất, `usedBytes` và `quotaBytes` (20 MB).
  - `POST /api/recordings` lưu thêm `song_id`.
  - `PATCH /api/recordings/[id]` đổi tên bản ghi (Zod 1..80 ký tự, kiểm tra `user_id`).
- **Đồng hồ bền vững & widget header**:
  - `PracticeTimerContext.tsx` lưu `localStorage` (`startedAt`, `accumulated`, `running`, `note`, `autoStart`, `toolCounts`), đồng bộ giữa các tab, tự bắt đầu khi mở công cụ, nhắc bỏ quên sau 10 phút không thao tác (tự tạm dừng sau 60s nếu không phản hồi và trừ thời gian bỏ quên).
  - `HeaderTimerPill.tsx` hiển thị `⏱ MM:SS` trên header/sidebar ở mọi trang khác `/practice` khi buổi tập đang chạy.
- **Khung công cụ 4 tab giữ nguyên trạng thái âm thanh (`PracticeStudio.tsx`)**:
  - Các tab ẩn bằng CSS (`hidden`) nên máy đếm nhịp và âm nền chạy song song không tắt khi chuyển tab; mỗi tab có chấm báo đang chạy.
  - **Máy đếm nhịp (`PracticeMetronome.tsx`)**: lookahead scheduler của engine, con lắc phẳng màu thương hiệu (`#2A1B37` / `#CFA55B` / `#5FB3A1`), 30–240 BPM (`−5/−1/+1/+5`), Tap tempo (trung bình 4 lần gõ, phím `T`), tên nhịp độ tự động (`Largo`–`Presto`), nhịp `2/4`, `3/4`, `4/4`, `6/8` & tuỳ chỉnh, chia phách (`1/2/3/4`), woodblock hoặc click, luyện tăng tốc tự động, phím tắt (`Space`, `↑`/`↓`, `Shift+↑`/`↓`, `T`), lưu `localStorage`.
  - **Âm nền (`IntonationDrone.tsx`)**: thêm `onActiveChange` & `presetRootMidi`; gộp link `/intonation` vào trong tab.
  - **Ghi âm (`PracticeRecorderTab.tsx`, `Recorder.tsx`)**: bỏ `songId="twinkle"` viết cứng; chọn Tự do / Bài học / Bài nhạc; đếm vào 1 ô nhịp; gợi ý tai nghe; gửi đúng `lessonId`/`songId`.
  - **Lên dây mini (`PracticeMiniTuner.tsx`)**: tải lười bằng `dynamic()`, AudioWorklet `Mic`, 4 nút dây `G/D/A/E`, link sang `/tuner`.
- **Danh sách Bản ghi của tôi (`PracticeRecordingsPanel.tsx`)**:
  - Trình phát tuỳ chỉnh phẳng (bỏ `<audio controls>` mặc định), chỉ phát 1 bản tại 1 thời điểm kèm thanh tua khi đang phát.
  - Tìm kiếm, lọc (`Tất cả / Bài học / Bài nhạc / Tự do / Đã chia sẻ`), menu `⋯` (Đổi tên, Tạo/tắt/sao chép buổi biểu diễn ảo gộp từ `RecitalsManager`, Nộp cho lớp, Tải về, Xoá bằng hộp xác nhận thương hiệu — bỏ `confirm()`).
  - Thanh dung lượng đã dùng (`usedMB / 20 MB`) và trạng thái trống.
- **Tách `TechniqueLab`**: chuyển sang trang riêng `/practice/techniques` (thêm vào menu `Nav.tsx` và khóa `nav.techniques` trong `dict.ts`). Dưới khu chính của `/practice` giữ 3 thẻ gợi ý nhanh (`Bài tập hôm nay`) + thẻ `Phòng kỹ thuật →`.
- **Responsive**: Desktop `lg:grid-cols-[1fr_360px]` vừa màn hình đầu tiên `1366×768`; mobile có thanh buổi tập dính đáy trên thanh menu dưới và bottom sheet `"Bản ghi (N)"`.

### Trung thực về kiểm tra
- **Đã kiểm tra trong CLI**: dry-run `0014_v33_practice.sql` PASS (`20 ms`), `next typegen && tsc --noEmit && next build` (xem kết quả ngay dưới), kiểm tra HTTP live sau deploy (`/practice`, `/practice/techniques`).
- **Chưa kiểm tra được trong CLI**: chưa cài Playwright Chromium trong môi trường CLI nên chưa chụp ảnh `qa/practice/` ở 7 cỡ màn hình và chưa thử E2E micro/âm thanh/tap tempo trực tiếp trong trình duyệt.

---

## v3.4: Trang Hòa tấu — thu nhỏ khung bản nhạc, phóng to cần đàn (`/ensemble` — 2026-12-21T07:53 → 07:56+07:00)

### Đã triển khai
- **Tỉ lệ mới trong `EnsemblePlayer.tsx`**:
  - Bỏ hành vi tự ẩn cần đàn trên màn hình `< 1024px` / `< 740px` và bỏ `hidden sm:flex` — **cần đàn luôn hiện trên desktop, laptop, tablet và điện thoại**.
  - **Khuông nhạc**: bỏ `flex-1`, dùng chiều cao cố định `clamp(112px, 17vh, 150px)` ở chế độ mặc định `"Ưu tiên cần đàn"`, tăng nhẹ kích thước đầu nốt trong `Staff` (`rx="7.6" ry="5.6"`).
  - **Thanh kéo đổi tỉ lệ** (`role="separator"`, `aria-orientation="horizontal"`): hỗ trợ kéo bằng chuột/cảm ứng (Pointer Events), phím `↑`/`↓`, nhấp đúp để reset, lưu chiều cao vào `localStorage` (`violit-staff-h`).
  - **3 chế độ bố cục trong `⚙`**: `"Ưu tiên cần đàn"` (mặc định), `"Cân bằng"`, `"Ưu tiên bản nhạc"` (lưu vào `localStorage` `violit-fb-layout`).
  - **Cần đàn**: `flex-1` (`min-h-[200px]` desktop/tablet, `h-[28vh] max-h-[46vh] min-h-[150px]` full-width trên điện thoại).
  - **Ô nốt hiện tại**: desktop/tablet cột phải `196px` chữ to (`text-5xl` tên nốt, chấm màu dây, số ngón `28px`, nhãn thế bấm `Thế 1`/`Thế 3`, nốt kế tiếp, kim micro nếu bật); điện thoại là dải ngang gọn ngay dưới cần đàn + gợi ý xoay ngang đóng được (`violit-hide-rotate-hint`).
- **Vẽ lại `Fingerboard` (`src/components/MusicArt.tsx`)**:
  - `viewBox="0 0 900 260"`, `preserveAspectRatio="xMidYMid meet"`.
  - Màu phẳng chuẩn `BRAND.md`, **bỏ hoàn toàn `linearGradient id="fb"`**: gỗ mun phẳng `#1E1824`, viền `#2A1B37`, nut `#F6EDDF`, băng ngón `#CFA55B` 50%, 4 dây thân thiện mù màu (`G: #CFA55B`, `D: #C55D8A`, `A: #5FB3A1`, `E: #F6EDDF`).
  - Prop mới giữ tương thích ngược: `nextNote`, `size` (`sm | lg`), `showNames`, `highlightString`.
  - Chấm nốt đang chơi (`r=20`, số ngón `22px`, hiệu ứng `animate-pop`), dây buông rỗng ở nut ghi `0`, **nốt kế tiếp** (`nextNote`) là vòng rỗng nét đứt mờ 60%, làm nổi dây đang chơi và mờ các dây khác xuống 45%, nhãn `Thế 3` / `Pos 3` cho nốt cao.
- **Mở rộng `fingeringFor` (`src/lib/music.ts`)**: hỗ trợ thế 3 trên dây Mi (`C6–E6+`), không bao giờ để trống chấm ngón.
- **Truyền nốt kế tiếp (`src/components/audio/usePlayAlong.ts`)**: thêm `nextIndex` và `nextNote` (bỏ qua dấu lặng).

### Danh sách bài có nốt ngoài thế 1 (cần thế 3, MIDI > 83 / trên B5)
Qua rà soát toàn bộ `src/content/repertoire/*.ts`:
1. `turkish-march` (`advanced.ts`): `C6`
2. `wohlfahrt-45-1` (`etudes.ts`): `C6`
3. `hrimaly-d-major` (`etudes.ts`): `C#6`, `D6`
4. `kayser-20-1` (`etudes.ts`): `C6`
5. `kreutzer-2` (`etudes.ts`): `C6`
6. `traumerei` (`intermediate.ts`): `D6`
7. `clair-de-lune` (`modern.ts`): `C6`

### Trung thực về kiểm tra
- **Đã kiểm tra trong CLI**:
  - `Select-String` xác nhận không còn `linearGradient` / `id="fb"` trong `Fingerboard`.
  - Unit test `fingeringFor`: `G3`, `A4`, `E5`, `B5` (`pos: 1`) và `C6`, `C#6`, `D6`, `E6` (`pos: 3`) đều trả đúng dây/ngón.
  - `npx tsc --noEmit && npx next build` (xem kết quả ngay dưới).
- **Chưa kiểm tra được trong CLI**: chưa cài Playwright Chromium trong môi trường CLI nên chưa chụp ảnh `qa/ensemble-fb/` (8 cỡ màn hình, 3 chế độ bố cục, VI/EN) và chưa đo `getBoundingClientRect()` trực tiếp trên trình duyệt.

---

## v3.5–v3.8: Phòng thu Hòa tấu từ xa trực tuyến (`/remote-ensemble` — đính chính trung thực)

### Quyết định kiến trúc
- **Lưu trữ âm thanh**: Môi trường Vigebit Node không có `VibeFiles` SDK → dùng **PostgreSQL `bytea` chia chunk 1 MB** (`ensemble_take_chunks`), giới hạn cấu hình qua `app_settings.ensemble_limits`.
- **Báo hiệu Live WebRTC**: Không chạy custom WebSocket server → dùng **SSE (`GET .../live/events`) + POST (`POST .../live`)** qua bảng `ensemble_signals`.

### Bảng trạng thái trung thực (sau kiểm tra độc lập)
| Tính năng | Trạng thái | Ghi chú thực tế |
|---|---|---|
| CSDL `0015_v35_ensemble_studio.sql` & backfill | **Đã làm** | Idempotent, 56 bảng trên Vigebit. |
| Phân quyền dự án & an toàn trẻ em | **Làm một phần** | Sửa lỗi bỏ sót owner/class_members ở `v3.9`. |
| Thu âm trong dự án & upload chia chunk | **Làm một phần** | Có khung thu âm + hàng đợi IndexedDB; sửa giới hạn `Content-Length`/chunk/quota ở `v3.9`; còn lỗi trừ đếm vào & đo độ trễ ở `v3.9.1`. |
| Trình dựng đa bè (timeline) & FX & xuất WAV | **Làm một phần** | Có canvas `peaks`, cắt/chia/xoá, undo/redo, FX drawer & xuất WAV; **chưa có** kéo-dời/kéo-cắt/kéo-fade chuột, **chưa có** comping; LUFS đang thiếu K-weighting/gating (sẽ sửa ở `v3.10`). |
| Phòng Live WebRTC (`RTCPeerConnection`) | **Chưa làm** | `v3.8` mới có giao diện + signaling SSE/POST + đếm nhịp; **chưa khởi tạo `RTCPeerConnection`** nên chưa truyền âm thanh (sẽ làm ở `v3.10`). |
| Thu âm cục bộ trong Live | **Chưa làm** | Sẽ làm ở `v3.10`. |
| Thu chèn (punch-in) & thu lặp đoạn | **Chưa làm** | Sẽ làm ở `v3.10`. |
| Cổng chặn nhiễu / giảm ồn / WebCodecs | **Chưa làm** | Chưa triển khai; ẩn/gắn nhãn ở `v3.10`. |

---

## v3.9: Security hotfix (2026-12-21T08:35+07:00)

### Đã sửa
1. **Khoá `is_minor`** (`src/app/api/profile/route.ts`): người dùng chỉ được chuyển `false -> true`; gửi `isMinor: false` khi `is_minor = true` hoặc `guardian_status <> 'none'` trả **`403 minor_status_locked`**.
2. **Chặn tài khoản bị khoá** (`src/lib/api.ts`, `src/lib/admin-auth.ts`): `guard()` trả `403 suspended` khi `suspended_at` khác NULL; `requireAdminPage` và `requireAdminApi` trả `404` khi admin bị khoá.
3. **Khóa sửa cấu hình email qua `/api/admin/services`**: từ chối `kind = 'email'`, allowlist khóa `config` theo từng loại dịch vụ, đổi `isDefault` hoặc bật `payment` yêu cầu vai trò `owner` + phiên đăng nhập mới (`< 15 phút`).
4. **Chống chèn HTML vào email** (`src/lib/escape-html.ts`): áp dụng `escapeHtml()` trong `consent/request/route.ts` và `admin/services/email/route.ts`.
5. **TURN tạm thời theo `use-auth-secret`** (`src/lib/ensemble-auth.ts`, `live/route.ts`): sinh credential HMAC-SHA1 có hạn `<= 600s` chỉ cho người đang `active` trong phiên Live; không bao giờ trả secret gốc.
6. **Chặn vượt giới hạn upload** (`takes/route.ts`, `exports/route.ts`, `teach/apply/files/route.ts`): kiểm tra `Content-Length` trước khi đọc body, giới hạn `chunkIndex < ceil(sizeBytes / 1MB)` và chunk `<= 1.5 MB`, kiểm tra lại tổng byte ở bước `finish` (sai thì xoá take).
7. **Quy tắc trẻ em ở Hòa tấu từ xa** (`ensemble-auth.ts`, `remote-ensemble/route.ts`): chặn trẻ tạo dự án riêng, kiểm tra cả nhánh owner và xác nhận lại `class_members.status = 'active'` trên mỗi request.
8. **Xác thực tín hiệu Live** (`live/route.ts`, `live/events/route.ts`): kiểm tra `sessionId` thuộc `projectId`, cả người gửi/nhận phải là `active` participant, ngắt SSE ngay khi bị kick, dùng `last-event-id`/`seenIds` chống phát lặp khi reconnect.
9. **Phân quyền `/api/admin/users`**: chỉ `owner` mới khoá/mở khoá/xoá tài khoản có `admin_role`, cấm tự khoá chính mình, chặn `support` dùng `revealEmail`.
10. **Lỗi nhỏ bảo mật**:
    - `recitals/route.ts`: chặn trẻ chưa có đồng ý phụ huynh đặt `is_public = true`.
    - `consent/[token]/route.ts`: thêm `RETURNING id` chống tranh chấp khi gửi đồng thời.
    - `admin/users/route.ts`: validate `expiresAt` bằng `z.string().datetime()`.
    - Thêm `layout.tsx` gọi `requireAdminPage(perm)` cho `/admin/secrets`, `/plans`, `/flags`, `/users`, `/broadcasts`, `/services`, `/reports`, `/audit`.
    - Thêm rate limit (`checkRateLimit`/`recordRateLimit`) cho `create` và `join`/`join-track` của Hòa tấu từ xa.

### Kiểm tra v3.9
- `tsc --noEmit` + `next build` + unit test `escapeHtml` & HMAC TURN + deploy `#0104e48` (`56 tables`, HTTP `200`).
- Live check: `/` → `200`, `/admin/secrets`, `/admin/users`, `/admin/plans`, `/api/admin/services` → `404` khi chưa đăng nhập, `/opengraph-image` → `200`.
- Chưa có `@electric-sql/pglite` / tài khoản test JWT trong CLI nên chưa chạy E2E tự động với user bị khoá / trẻ gửi `isMinor: false`.

---

## v3.9.1: Sửa lỗi chức năng (2026-12-21T08:40+07:00)

### Đã sửa
1. **Xoá bản ghi & tài khoản (`recordings/[id]/route.ts`, `PracticeRecordingsPanel.tsx`, `delete-account.ts`)**:
   - Dọn đủ 5 FK (`recording_feedback`, `recitals`, `submissions`, `ensemble_tracks`, `ensemble_takes`) trong transaction trước khi xoá `recordings`; UI kiểm tra `res.ok` trước khi báo đã xoá.
   - Rà soát `information_schema` thật trên Vigebit (đủ **48 FK** trỏ về `profiles`): bổ sung dọn toàn bộ bảng `v3.5–v3.8` (`ensemble_*`) và các bảng admin (`content_reports`, `broadcasts`, `site_banners`, `coupons`, `secrets`, `plan_price_history`, `app_settings`) vào `deleteUserAccountTx`.
2. **Khoá lạc quan & tham chiếu clip (`remote-ensemble/[projectId]/route.ts`)**: dùng `UPDATE ... WHERE mix_version = expectedVersion RETURNING mix_version` trong transaction; kiểm tra mọi `partId`/`takeId` đều thuộc đúng `projectId`.
3. **Chống ghi đè thay đổi chưa lưu trên timeline (`TimelineEditorTab.tsx`)**: thêm `dirtyRef`, không ghi đè khi parent reload; `undo`/`redo` tự lên lịch lưu.
4. **Take đặt lệch & đo độ trễ sai (`takes/route.ts`, `upload-queue.ts`, `RecordPartTab.tsx`)**: trừ `countInMs` + `latencyMs` khỏi `in_ms`; cảnh báo và không tự đặt take thu ở tempo chậm lên timeline gốc; viết lại đo độ trễ so với thời điểm **click thật trên AudioContext** (thay cho lần gõ đầu tiên).
5. **Take bỏ dở**: tự xoá take `upload_complete = false` quá 24 giờ và không tính vào hạn mức.
6. **Stream phát âm thanh take (`takes/[takeId]/audio/route.ts`)**: phát dạng `ReadableStream` từng chunk từ PostgreSQL (không gộp 3 bản sao RAM) và hỗ trợ HTTP `Range` (`206 Partial Content`, `Accept-Ranges: bytes`).
7. **Phòng Live (`LiveRoomTab.tsx`, `live/route.ts`)**: chỉ chủ phòng thấy nút Duyệt/Khoá/Kết thúc (`myUserId` từ server); chủ phòng cũng nghe click khi bấm đếm nhịp; bù lệch đồng hồ theo `serverNowMs` + RTT/2; phát sự kiện `session_ended` để dừng click; chống phát lặp SSE bằng `id`/`afterId`.
8. **Trạng thái online (`RemoteEnsembleDetail.tsx`)**: refresh danh sách thành viên/comments/exports/takes mỗi 20s cùng heartbeat (không ghi đè timeline dirty).
9. **Thế bấm ngoài phạm vi (`music.ts`, `MusicArt.tsx`)**: nốt cao hơn `E6` trả `null` thay vì kẹp về offset 12, hiện nhãn `"Ngoài phạm vi"` / `"Out of range"`.
10. **Hạn mức 20 MB phòng tập (`api/recordings/route.ts`)**: kiểm thật `sum(size_bytes) + buf.length <= 20 MB` ở server (`409 quota_bytes_exceeded`).
11. **Ảnh OG (`opengraph-image.tsx`)**: đọc trực tiếp `src/assets/fonts/BeVietnamPro-Regular.ttf` và `BeVietnamPro-Bold.ttf` đóng gói trong repo thay vì `node_modules/@fontsource/...`.
12. **3 lỗi giao diện cũ**: đã kiểm tra code xác nhận `PublicHeaderClient.tsx` có `whitespace-nowrap` + `"Bắt đầu"` gọn ở `< sm`; `globals.css` có `font-variant-numeric: lining-nums tabular-nums`; `JoinClassClient.tsx` chỉ hiện `t("jn.notFound")` khi mã sai. *(Chưa chụp ảnh bằng Playwright do môi trường CLI không có Chromium.)*

---

## v3.10: Hoàn thiện phòng thu Hòa tấu từ xa (2026-12-21T08:42+07:00)

### Đã hoàn thành
1. **WebRTC thật (`LiveRoomTab.tsx`)**:
   - Khởi tạo `RTCPeerConnection` mesh cho tối đa 4 người chơi + khán giả (`recvonly`), dùng `iceServers` (STUN + HMAC TURN tạm thời từ server khi active).
   - Bắt tay `offer`/`answer`/`ice` qua SSE + POST (`myUserId < peerId` gửi offer tránh glare), phát `<audio autoPlay playsInline>` kèm hiển thị trạng thái kết nối từng peer và thanh mức tín hiệu remote (`AnalyserNode`).
2. **Tự thu cục bộ chất lượng cao trong Live (`LiveRoomTab.tsx`)**: tuỳ chọn bật/tắt `MediaRecorder` thu micro thô trong phiên Live và tự tải lên thành take (`Live HQ`) khi rời phòng/kết thúc.
3. **Kéo-thả trực tiếp trên timeline (`TimelineEditorTab.tsx`)**: hỗ trợ pointer drag để **dời clip** (snap grid), **cắt mép trái/phải** (`in_ms`/`out_ms`), và **kéo góc trên để fade in/out** kèm hình nêm trực quan.
4. **LUFS chuẩn ITU-R BS.1770-4 (`src/lib/ensemble-dsp.ts`, `studio-mix.ts`)**: lọc K-weighting 2 tầng biquad theo đúng `sampleRate` + block 400 ms (overlap 75%) + absolute gate `−70 LUFS` + relative gate `−10 LU`.
   - Unit test với tín hiệu tham chiếu 1 kHz: `monoNeg20Lufs = -20.04` (chuẩn `−20.0 ± 1.0 LUFS`), `gatedLufs = -20.38`, `silenceLufs = -70`.

### Chưa làm (đã gắn nhãn "Sắp có" trên giao diện, không có nút giả)
- Thu chèn (punch-in), thu lặp đoạn (loop), xuất bản nén bằng WebCodecs.
- **Chưa kiểm thử E2E bằng Playwright**: môi trường CLI không có Chromium/fake-mic nên chưa chạy bài test 2 tab Chromium đo mức tín hiệu WebRTC thực tế hay chụp ảnh màn hình `375px`/`1440px`.

---

## v3.10.1: Kiểm tra sâu, sửa lỗi `countInMs`, streaming limit, Noise Gate & Ghép take (2026-12-21T08:47+07:00)

### Đã phát hiện & sửa thêm
1. **Lỗi `countInMs` vượt giới hạn Zod `latencyMs <= 1000`** (`takes/route.ts`, `upload-queue.ts`): tách riêng `countInMs` (tới `30_000 ms`) khi gọi `finish` để `lag` của thiết bị giữ đúng độ trễ thật và upload có đếm vào 1–2 ô nhịp không bị `400 bad_request`.
2. **Streaming byte limit (`src/lib/read-body-limited.ts`)**: thay `req.arrayBuffer()` ở `takes/route.ts` và `exports/route.ts` để chặn cả request chunked thiếu `Content-Length`, bảo vệ RAM 512 MB.
3. **Bộ đếm tap calibration (`RecordPartTab.tsx`)**: sửa hiển thị `{n}/8` → `{n}/4` khớp logic median 4 lần gõ.
4. **Cổng chặn nhiễu thật (`applyNoiseGate` trong `ensemble-dsp.ts` + `studio-mix.ts` + `TimelineEditorTab.tsx`)**: gate RMS mượt (attack 4ms, release 80ms, suy giảm −24 dB nhẹ tránh bơm tiếng, `≤ -65 dB` = tắt).
5. **Ghép take thật (`TimelineEditorTab.tsx`)**: thêm nút `+ Take #N` trong ngăn FX để chèn bất kỳ take nào tại `playheadMs` phục vụ comping không phá huỷ.

### Kiểm chứng thực tế trên DB/site thật
- **`/opengraph-image`**: `HTTP 200`, `Content-Type: image/png`, `28,907 bytes` (dùng font `BeVietnamPro-*.ttf` trong repo).
- **`/api/profile/export`**: kiểm tra trực tiếp `information_schema` trên Vigebit xác nhận đủ **73/73 cột** đều tồn tại khớp tên.
- **`deleteUserAccountTx`**: rà đủ **69 ràng buộc FK** (`NO ACTION`) trên Vigebit trỏ về `profiles`/`recordings`/`ensemble_*`; thứ tự xoá lá → gốc bao phủ đầy đủ.
- Unit tests (`BS.1770-4` + `applyNoiseGate` + `countInMs` payload): xem log build ngay dưới.







