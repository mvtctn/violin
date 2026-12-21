# Violit: Hướng dẫn thương hiệu / Brand guide

## 1. Thương hiệu là gì

**Violit**: Violin + *lit* (được thắp sáng). Một học viện violin trực tuyến giúp người mới bắt đầu tự học có lộ trình, có nhạc đệm, có phản hồi, từng bước "thắp sáng" tiếng đàn của mình.

- **Sứ mệnh:** Ai cũng có thể chơi violin, kể cả khi bắt đầu từ con số 0 và không có thầy bên cạnh.
- **Lời hứa:** Lộ trình rõ ràng, luyện tập vui, tiến bộ thấy được.
- **Tagline:**
  - VI: *Thắp sáng tiếng đàn của bạn.*
  - EN: *Light up your violin.*
- **Dòng phụ trong logo:** VIOLIN ACADEMY.

### Tính cách
| Là | Không phải |
|---|---|
| Thanh lịch, cổ điển nhưng hiện đại | Cầu kỳ, rườm rà |
| Ấm áp, kiên nhẫn như một người thầy | Hàn lâm, khó gần |
| Chính xác, đáng tin | Phóng đại, hứa hẹn quá đà |
| Khích lệ | Trẻ con, kiểu game |

### Giọng văn
- Xưng "bạn"; câu ngắn, rõ, tích cực. Dùng thuật ngữ âm nhạc chuẩn, có giải thích khi cần.
- Không phóng đại ("số 1", "thần tốc"), không bịa số liệu hay lời khen.
- EN: warm, clear, encouraging; British/American spelling consistent (American).

## 2. Logo

### Biểu tượng
Một **cây violin phẳng (flat) nghiêng 32° sang phải, với cây vĩ cắt chéo** gần ngựa đàn. Chỉ dùng mảng màu phẳng, **không gradient, không bóng đổ, không viền phát sáng**.
- Thân đàn màu vàng đồng, có eo chữ C và góc đàn rõ.
- Cần đàn, đầu cuộn (scroll) và 4 khóa lên dây.
- Phím đàn, cái giữ dây và 2 lỗ f màu tím đêm.
- Ngựa đàn, 4 dây và cây vĩ màu kem.

### Chữ (wordmark)
**VIOLIT** viết hoa, kiểu serif tương phản cao (Didone):
- Nét đứng đậm, nét ngang mảnh như sợi tóc.
- Chữ O có trục đứng.
- Giãn chữ rộng, gợi nhãn đàn châu Âu và áp phích hòa nhạc.

Chữ được dựng bằng hình học, không dùng font, nên không phụ thuộc vào việc tải font.

### Các tệp (thư mục `design/brand/`, sinh từ `build.mjs`)
| Tệp | Dùng cho |
|---|---|
| `violit-app-icon.svg` | Icon app, apple-touch-icon, logo vuông |
| `violit-app-icon-maskable.svg` | Icon PWA Android (maskable, tràn viền) |
| `violit-favicon.svg` | Favicon 16–48 px (bản rút gọn: chỉ có bóng đàn, không vĩ, không dây) |
| `violit-mark.svg` | Biểu tượng trên nền tối |
| `violit-mark-onlight.svg` | Biểu tượng trên nền sáng |
| `violit-mark-mono-night.svg` / `-mono-cream.svg` | In một màu, khắc, dập nổi |
| `violit-lockup-header.svg` | Header website (ngang, không dòng phụ) |
| `violit-lockup-horizontal.svg` / `-onlight.svg` | Ngang, có VIOLIN ACADEMY |
| `violit-lockup-stacked.svg` / `-onlight.svg` | Dọc: trang đăng nhập, chứng chỉ, ảnh OG |
| `violit-wordmark-light.svg` / `-dark.svg` | Chỉ có chữ |

### Quy tắc dùng logo
- **Vùng an toàn:** để trống xung quanh logo tối thiểu bằng chiều cao chữ I.
- **Cỡ nhỏ nhất:**
  - Bản ngang: rộng 120 px.
  - Biểu tượng đầy đủ: 40 px.
  - Dưới 40 px: dùng `violit-favicon.svg`.
- **Không được:**
  - Kéo méo hoặc đổi tỉ lệ.
  - Xoay khác 32°.
  - Thêm gradient, bóng đổ, viền hay hiệu ứng phát sáng.
  - Đổi màu ngoài bảng màu.
  - Đặt trên ảnh rối mà không có nền.
  - Gõ lại chữ VIOLIT bằng font khác.

## 3. Màu sắc (toàn bộ là màu phẳng)
| Tên | HEX | Vai trò |
|---|---|---|
| Đồng vàng / Bronze Gold | `#CFA55B` | Màu chính: logo, nút chính, điểm nhấn |
| Đồng đậm / Deep Bronze | `#9C7432` | Vàng trên nền sáng (đạt tương phản) |
| Vàng sáng / Pale Gold | `#EED9A4` | Hover, nhãn nhỏ trên nền tối |
| Tím đêm / Night | `#171020` | Nền chính, chữ trên nền sáng |
| Tím đêm sâu / Deep Night | `#0D0912` | Nền ngoài cùng, chân trang |
| Tím mận / Plum | `#2A1B37` | Thẻ, khối nổi trên nền tối |
| Kem / Cream | `#F6EDDF` | Chữ trên nền tối, nền sáng |
| Hồng nhung / Velvet Rose | `#C55D8A` | Nhấn phụ: huy hiệu, nhãn |
| Xanh ngọc / Teal | `#5FB3A1` | Trạng thái đúng, thành công, cao độ chuẩn |

**Tỉ lệ dùng màu:** khoảng 70% tím đêm, 20% kem, 8% đồng vàng, 2% hồng và xanh ngọc. Màu vàng là điểm nhấn, không phải màu nền.

**Không dùng gradient** cho logo, icon hay nút chính. Nền trang có thể dùng mảng màu phẳng xếp lớp.

## 4. Chữ
- **Tiêu đề:** Cormorant Garamond hoặc Playfair Display (OFL, có dấu tiếng Việt).
  - Đậm 600–700.
  - Tiêu đề lớn có thể viết hoa và giãn chữ 0.04em, theo tinh thần của wordmark.
- **Chữ thân:** Be Vietnam Pro (OFL), cỡ 400–600.
- **Số liệu, nhịp, BPM:** dùng `font-variant-numeric: tabular-nums`.
- **Nhãn nhỏ:** viết hoa, giãn chữ 0.2em, cỡ 11–12 px, như dòng VIOLIN ACADEMY.

## 5. Hình ảnh và minh hoạ
- Minh hoạ phẳng, cùng ngôn ngữ với logo: mảng màu phẳng, góc bo mềm, nét chi tiết màu tím đêm hoặc kem, không gradient.
- Icon giao diện: nét đều 1.75–2 px, đầu nét tròn, cùng một bộ.
- Ảnh chụp, nếu có, phải là ảnh thật có quyền sử dụng; tông ấm, ánh sáng sân khấu.

## 6. Liên hệ ý nghĩa
- **Cây đàn nghiêng và cây vĩ cắt chéo:** khoảnh khắc bắt đầu kéo nốt đầu tiên.
- **Màu đồng vàng:** màu gỗ phong đánh vecni và ánh đèn sân khấu, chữ "lit" trong tên.
- **Nền tím đêm:** khán phòng tối trước giờ biểu diễn.
