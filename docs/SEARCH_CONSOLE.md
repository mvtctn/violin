# Cài Google Search Console cho Violit

Search Console cho biết Google đã lập chỉ mục trang nào, người ta tìm từ khóa gì để tới site, và trang nào đang lỗi.

- Site: `https://violin.vigebit.app`
- Sitemap: `https://violin.vigebit.app/sitemap.xml`

## Bước 1. Thêm site

1. Mở <https://search.google.com/search-console> và đăng nhập Google. Nếu bạn quản lý `vigebit.app`, dùng đúng tài khoản đã xác minh tên miền đó.
2. Ở ô chọn trang web góc trên bên trái, bấm **Thêm trang web** (Add property).
3. Chọn **Tiền tố URL** (URL prefix), nhập `https://violin.vigebit.app/`, bấm **Tiếp tục**.

Tài khoản đã xác minh `vigebit.app` thì Google tự xác minh luôn site con này. Thấy báo đã xác minh thì sang thẳng Bước 3.

## Bước 2. Xác minh bằng thẻ HTML

Chỉ cần khi Google chưa tự xác minh.

1. Trong bảng xác minh, mở mục **Thẻ HTML** (HTML tag) và sao chép mã nằm trong `content="..."`. Mã này không phải bí mật.
2. Lưu mã vào Vigebit, chạy tại thư mục dự án:

   ```powershell
   .\vgit.cmd env set "GOOGLE_SITE_VERIFICATION=MÃ_CỦA_BẠN"
   ```

3. Deploy lại theo mục deploy trong `GHI_CHU.md`. App chỉ nhận biến mới sau khi deploy.
4. Kiểm tra thẻ đã lên trang chủ:

   ```powershell
   (Invoke-WebRequest https://violin.vigebit.app -UseBasicParsing).Content -match 'google-site-verification'
   ```

   Kết quả phải là `True`.
5. Quay lại Search Console, bấm **Xác minh** (Verify).

Giữ nguyên biến này sau khi xác minh: Google kiểm tra lại định kỳ, mất thẻ là mất quyền. Nhiều người cùng xác minh thì ghi các mã cách nhau bằng dấu phẩy.

Đừng chọn cách xác minh bằng Google Analytics: site chỉ tải mã đo sau khi khách đồng ý cookie, nên Google không thấy mã.

## Bước 3. Nộp sitemap

1. Menu trái, chọn **Sơ đồ trang web** (Sitemaps).
2. Ở ô **Thêm sơ đồ trang web mới**, dán `https://violin.vigebit.app/sitemap.xml`. Nếu ô đã in sẵn tên miền phía trước thì chỉ nhập `sitemap.xml`.
3. Bấm **Gửi** (Submit). Trạng thái cần đạt là **Thành công** (Success).

Chỉ nộp một lần. Sitemap đọc bài từ cơ sở dữ liệu, nên thêm bài mới là tự có, Google tự quay lại đọc.

Nếu báo **Không thể tìm nạp** (Couldn't fetch): mở địa chỉ sitemap trong cửa sổ ẩn danh. Mở được thì chờ, Google tự thử lại trong vài ngày. Không mở được thì site đang lỗi.

## Bước 4. Xin lập chỉ mục các trang chính

Dán từng địa chỉ vào ô **Kiểm tra URL** trên cùng, rồi bấm **Yêu cầu lập chỉ mục** (Request indexing):

- `https://violin.vigebit.app/`
- `https://violin.vigebit.app/ban-nhac`
- `https://violin.vigebit.app/nghe-nhac`
- `https://violin.vigebit.app/giao-trinh`
- `https://violin.vigebit.app/hoc-thu`
- `https://violin.vigebit.app/len-day-violin`

Google giới hạn số lần xin mỗi ngày. Các trang bản nhạc để Google tự tìm qua sitemap.

## Theo dõi

Dữ liệu bắt đầu có sau vài ngày. Google không cam kết lập chỉ mục mọi trang trong sitemap.

| Báo cáo | Xem gì |
| --- | --- |
| **Hiệu suất** (Performance) | Từ khóa, lượt hiển thị, lượt nhấp, vị trí |
| **Trang** (Pages) | Trang đã và chưa lập chỉ mục, kèm lý do |
| **Sơ đồ trang web** (Sitemaps) | Lần đọc gần nhất, số trang tìm thấy |

Các lý do sau là bình thường với site này:

- **Bị chặn bởi robots.txt**: khu vực cá nhân như `/dashboard`, `/learn`, `/practice`.
- **Bị loại trừ bởi thẻ noindex**: hồ sơ người dùng, buổi diễn, trang phụ huynh.
- **Trang thay thế có thẻ chính tắc thích hợp**: link nghe một bài được dồn về trang bản nhạc của bài đó.

Cần xem lại nếu trang trong sitemap báo **Lỗi máy chủ (5xx)** hoặc **Không tìm thấy (404)**.

## Sitemap gồm những gì

Mã nguồn ở `src/app/sitemap.ts`; `src/app/robots.ts` đã khai báo địa chỉ sitemap cho mọi công cụ tìm kiếm.

- Các trang công khai: trang chủ, kho bản nhạc, nghe nhạc, giáo trình, học thử, lên dây, máy đếm nhịp, âm giai, đăng nhập.
- Trang riêng của từng bản nhạc, kèm ngày đưa lên.
- Mỗi trang có bản tiếng Anh (mặc định) và tiếng Việt (`?lang=vi`), nối với nhau bằng `hreflang`.

Thêm trang công khai cố định mới thì thêm một dòng `bothLanguages("/duong-dan", ...)` vào `staticRoutes`.

## Nguồn

- [Thêm trang web vào Search Console](https://support.google.com/webmasters/answer/34592)
- [Xác minh quyền sở hữu](https://support.google.com/webmasters/answer/9008080)
- [Báo cáo Sơ đồ trang web](https://support.google.com/webmasters/answer/7451001)
