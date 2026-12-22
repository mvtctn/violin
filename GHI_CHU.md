# Ghi chú công việc – 22/12/2026

Dự án Violit · Site thật: https://violin.vigebit.app · Kho mã: https://github.com/mvtctn/violin

## 1. Trạng thái

| Việc | Tình trạng |
|---|---|
| Đợt sửa nhanh + Google Analytics | Commit `006757d`, [PR #1](https://github.com/mvtctn/violin/pull/1) đang mở, CI đạt, chưa merge |
| Chép nhạc mới | Commit `3fee62a`, nhánh `feat/trial-home-dashboard`, đã push, mở PR vào `main` |
| Học thử, trang chủ, dashboard, nút bấm mobile | Commit `6a8ebcb`, cùng nhánh trên |
| Deploy lên Vigebit | Xong lúc 22:14 ngày 22/12, bản `6a8ebcb-mxyugraj` đang chạy |

Nhánh `feat/trial-home-dashboard` chứa luôn thay đổi của PR #1.

## 2. Đã làm

### Chép nhạc từ bản thu hoặc tệp tải lên (`/arrange`)
Điểm khớp nốt (thang 100) trên 4 bài không dùng khi tinh chỉnh. Bản thu được dựng từ mẫu đàn thật, chưa phải người thật chơi.

| Loại bản thu | Trước | Sau |
|---|---|---|
| Violin một mình | 97 | 100 |
| Thu bằng điện thoại, phòng vang | 77 | 100 |
| Có piano đệm | 7 | 92 |
| Có đàn dây đệm | 12 | 85 |

- Tệp dài hơn 90 giây: người dùng chọn đoạn cần chép.
- Xử lý ở luồng riêng nên trang không đứng; có nút Hủy.
- Nghe thấy nhạc đệm thì báo là có thể phải sửa vài nốt.
- Mã chính: `src/lib/arrange/pitch-track.ts`, `transcribe.ts`, `listen.ts`, `src/components/arrange/ClipPicker.tsx`.

### Giao diện điện thoại
- Hầu hết nút, ô nhập và liên kết cao ít nhất 40px. Đo 26 trang ở khổ 320px và 375px, không còn nút bị cắt.
- Đã sửa: nút menu đầu trang, nút "+5" của máy đếm nhịp, ô chọn bài ở Violin Hero, chữ bị cắt trong bảng "Thêm".

### Học thử, trang chủ, dashboard
- Khách kéo thử dây La mà không cần đăng nhập; kết quả học thử được giữ lại sau khi đăng nhập.
- Trang chủ còn khoảng một nửa độ dài. Site thật dùng giao diện "violet".
- Dashboard gọn quanh bài tập hôm nay.
- Bỏ biểu đồ kỹ năng vì nó hiển thị số không có thật.

Kiểm tra: build đạt, 69/69 test đạt.

## 3. Vấn đề đã gặp

| Vấn đề | Nguyên nhân | Cách xử lý |
|---|---|---|
| Nút ẩn trên điện thoại vẫn hiện, đẩy nút menu ra ngoài | `.btn` nằm ngoài lớp của Tailwind nên đè `hidden` | Đưa `display` của `.btn` vào `@layer components` |
| Nút "+5" bị cắt | Thanh trượt trong hàng flex không co lại | `min-width: 0` cho mọi thanh trượt |
| `vgit` không tìm thấy Node | Ứng dụng mở trước khi cài Node nên PATH còn cũ | Thêm `C:\Program Files\nodejs` vào PATH của phiên, hoặc mở lại ứng dụng |
| Tải lên hỏng ở phần 7/8 | Mạng tới Vigebit chậm, `vgit` chỉ chờ 90 giây cho mỗi phần 4 MB | Đẩy lại cùng gói |
| Mở PowerShell mới thấy dòng đỏ "running scripts is disabled" | Trình cài `vgit` thêm tệp hồ sơ PowerShell, còn Windows đang chặn chạy script | Không ảnh hưởng, `.\vgit.cmd` vẫn chạy. Muốn hết thì xóa khối `VibeGit vgit` trong `Documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1` |
| Vigebit từ chối, HTTP 409 | Bản live là commit `9999c5e`, không có trên GitHub | So với `main`, bạn cho phép ghi đè, đẩy bằng `--force-base` |

**Về commit `9999c5e`:** nhiều khả năng nó được deploy từ bản sao khác của dự án; `OVERNIGHT_LOG.md` có nhắc tới `D:\MVT\Vibe\Violin`. So với `main` (`c69436e`), 26/26 tệp giao diện công khai giống hệt, nhưng số tệp trong gói lệch (3123 và 3143) và mã máy chủ không so được từ ngoài.

## 4. Deploy lần sau

1. Đảm bảo mã đã push lên GitHub. Chỉ deploy từ **một** bản sao, nếu không Vigebit sẽ lại báo 409.
2. Đóng gói, không gửi SQL (bỏ `--no-sql` khi đợt đó có migration mới):
   ```powershell
   .\vgit.cmd commit --no-sql -m "mô tả"
   ```
3. Đẩy lên:
   ```powershell
   .\vgit.cmd push
   ```

- Không dùng `vgit deploy --env`: nó thay biến môi trường của site bằng `.env.local`, vốn trỏ tới cơ sở dữ liệu trên máy này.
- Quay lại bản trước đợt này:
  ```powershell
  .\vgit.cmd rollback 9999c5e-mxyjl64z
  ```

## 5. Còn lại

**Cần bạn làm hoặc quyết định**
- [ ] Merge PR của `feat/trial-home-dashboard` (đã gồm PR #1), để `main` khớp với site.
- [ ] Xem bản sao ở `D:\MVT\Vibe\Violin` (nếu còn) có mã nào chưa push không.
- [ ] Đặt `GA_MEASUREMENT_ID` trên Vigebit thì Google Analytics mới chạy.
- [ ] Bổ sung chính sách riêng tư: tên đơn vị vận hành, email liên hệ, thời gian lưu dữ liệu.
- [ ] Kiểm tra bản quyền bài "Chiều Lên Bản Thượng".
- [ ] Thử đăng nhập Google thật từ một lời mời vào lớp.

**Chưa kiểm tra**
- Điện thoại thật, giọng hát thật.
- Nền sáng và bản tiếng Anh của các màn hình mới.
- Các trang cần đăng nhập trên site thật (mới thử trên máy này).
- Cài như ứng dụng và dùng ngoại tuyến: trình duyệt dùng để thử không đăng ký được service worker nào, kể cả với tệp không tồn tại. `sw.js` không đổi trong đợt này và site trả về đúng tệp; nên mở thử bằng Chrome.

**Giới hạn đã biết**
- Chép nhạc chưa hỗ trợ liên ba và nhịp 6/8.
- Nhạc đệm to gần bằng giai điệu thì vẫn sai nhiều hơn.

**Chưa bắt đầu (gói 3)**
- Trang tiếng Anh riêng `/en/`, bộ nhớ đệm, bản nhạc đủ bài, bài viết, trang giáo viên.
