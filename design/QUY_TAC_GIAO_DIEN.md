# Quy tắc giao diện Violit

Dùng khi chỉnh giao diện app Android, iPhone. Giữ nguyên tính năng, luồng và nội dung bài học; chỉ đổi cách trình bày. Logo, bảng màu gốc và giọng văn theo `design/brand/BRAND.md`.

**Tinh thần:** khán phòng trước giờ diễn. Tối, ấm, yên, một điểm sáng duy nhất.

Sang trọng ở đây đến từ khoảng trống, chữ đẹp và sự tiết chế, không đến từ hiệu ứng hay nhiều màu vàng. Khi phân vân giữa thêm và bớt, chọn bớt.

## 1. Năm quy tắc gốc

1. **Mỗi màn hình có một điểm nhấn.** Một nút vàng, hoặc một con số lớn, hoặc một hình. Mọi thứ khác lùi lại.
2. **Khoảng trống thay cho khung.** Tách nhóm bằng khoảng cách trước, đường kẻ mảnh sau, thẻ là lựa chọn cuối.
3. **Vàng là điểm sáng, không phải màu nền.** Tối đa khoảng 8% diện tích màn hình.
4. **Mảng màu phẳng.** Không chuyển màu, bóng đổ, viền phát sáng hay kính mờ.
5. **Chữ làm phần trang trí.** Tiêu đề có chân, cỡ lớn, thay cho icon và hình minh họa phụ.

## 2. Màu

Chỉ dùng tên màu có sẵn, không viết mã hex trong component.

| Vai trò | Tên | Nền tối | Nền sáng |
|---|---|---|---|
| Nền màn hình | xem mục 9 | `#171020` | `#FAF6EE` |
| Thanh dưới, vùng lùi | xem mục 9 | `#0D0912` | `#F1E9DC` |
| Khối nổi | `plum` (nền sáng: trắng) | `#2A1B37` | `#FFFFFF` |
| Chữ chính | `cream` | `#F6EDDF` | `#1F1727` |
| Chữ phụ | `muted` | `#B8AB9B` | `#5F5347` |
| Điểm nhấn | `gold` | `#CFA55B` | `#875E19` |
| Đúng, chuẩn, xong | `teal` | `#5FB3A1` | `#1A6F5F` |
| Dây Rê, nhãn hiếm | `rose` | `#C55D8A` | `#A63A69` |
| Đường kẻ | `cream` 12% | | |

- `gold` chỉ dành cho: nút chính, mục đang chọn, con số quan trọng nhất. Không tô vàng một từ trong tiêu đề.
- `rose` chỉ dùng cho chữ từ 24px trở lên trên nền `plum`, vì tương phản ở đó là 4,0:1.
- Màu dây (Sol `gold`, Rê `rose`, La `teal`, Mi `cream`) chỉ dùng khi nói về đúng dây đó. Không dùng để trang trí danh sách, vì người mới học theo màu.
- Không cho mỗi cấp độ, mỗi ô số liệu một màu riêng.
- Lỗi: đỏ `#E0675E` trên nền tối, luôn kèm chữ giải thích.
- Không báo trạng thái chỉ bằng màu; thêm chữ hoặc dấu.

## 3. Chữ

Hai phông: **Playfair Display** cho tiêu đề và con số lớn, **Be Vietnam Pro** cho phần còn lại.

| Vai trò | Phông | Cỡ / dòng | Độ đậm |
|---|---|---|---|
| Con số, tên nốt chủ đạo | Playfair | 96 / 100 | 700 |
| Tiêu đề màn hình | Playfair | 34 / 42 | 700 |
| Tiêu đề nhóm | Playfair | 24 / 32 | 600 |
| Tên bài, tên mục | Be Vietnam | 18 / 26 | 600 |
| Nội dung | Be Vietnam | 16 / 25 | 400 |
| Chữ phụ | Be Vietnam | 14 / 21 | 400 |
| Nhãn thanh dưới | Be Vietnam | 11 / 14 | 500 |

- Tối đa 4 cỡ chữ trên một màn hình. Ngoài nhãn thanh dưới, không dùng chữ dưới 14px.
- Tối đa một con số 96px mỗi màn hình.
- Chỉ dùng độ đậm 700 cho Playfair và nút chính.
- Dòng cao đủ cho dấu tiếng Việt: Playfair không thấp hơn 1,2 lần cỡ chữ, trừ con số và tên nốt đứng một mình một dòng.
- Căn trái. Chỉ căn giữa ở màn đăng nhập, trạng thái trống và chứng chỉ.
- Không viết hoa cả dòng, trừ wordmark VIOLIT.
- Số thay đổi liên tục (BPM, cent, đồng hồ) dùng chữ số đều nhau để không nhảy.
- Vẫn đọc được khi người dùng tăng cỡ chữ hệ thống 1,3 lần: cho xuống dòng, không cắt chữ.

## 4. Khoảng cách và bố cục

- Thang: 4, 8, 12, 16, 24, 32, 48. Không dùng số ngoài thang.
- Lề hai bên 24. Dưới 360px rộng thì 16.
- Trong một nhóm: 8 đến 12. Giữa các nhóm: 32 đến 48. Khoảng cách ngoài luôn lớn hơn khoảng cách trong.
- Một cột trên điện thoại. Không xếp lưới 2 × 2 ô số liệu.
- Phần nhìn thấy khi vừa mở màn hình có tối đa 3 nhóm nội dung.
- Tên màn hình xuất hiện một lần. Màn ở thanh dưới: Playfair 34 trong trang. Màn con: Be Vietnam 18 trên thanh trên, trong trang không lặp lại.

## 5. Khung, góc và đường kẻ

- Thẻ chỉ dùng cho thứ bấm được như một khối, hoặc nội dung nổi tạm thời. Không lồng thẻ trong thẻ. Tối đa 1 thẻ nổi bật mỗi màn hình.
- Danh sách: hàng cao tối thiểu 56, ngăn bằng đường kẻ 1px, không bọc từng hàng trong thẻ.
- Góc bo chỉ có ba mức: 0 cho hàng và mảng tràn viền, 14 cho nút, ô nhập và thẻ, tròn hẳn cho nút phát nhạc, bộ lọc và ảnh đại diện. Riêng Android: nút bo tròn hai đầu.
- Khối nổi dùng màu `plum`, không viền, không bóng.
- Không đặt vạch màu ở cạnh trái thẻ.

## 6. Thành phần

**Nút**
- Chính: nền `gold`, chữ `#171020` (nền sáng: chữ trắng), cao 52, rộng hết cột. Mỗi màn hình một nút.
- Phụ: chỉ có chữ `cream`, hoặc viền 1px. Không đặt hai nút đậm cạnh nhau.
- Chữ trên nút là hành động, 1 đến 3 từ: "Học tiếp", "Bật micro". Không kèm emoji hay mũi tên.
- Vùng bấm tối thiểu 48 × 48, kể cả khi hình nhỏ hơn.

**Nhãn (chip):** chỉ dùng cho bộ lọc và lựa chọn. Thông tin như "Cơ bản", "4 bài" viết thành chữ phụ.

**Icon:** một bộ trong `Icons.tsx`, nét 1,75, cỡ 24. Không đặt trong ô vuông màu. Bỏ icon nếu chữ bên cạnh đã đủ nghĩa. Không dùng emoji hoặc ký hiệu như ▶ ■ ✓ trong câu chữ.

**Tiến độ:** thanh phẳng cao 3px, một màu, kèm số "8 / 33 bài". Mỗi màn hình tối đa một thanh.

**Thanh dưới:** giữ 5 mục. Mục đang chọn dùng `gold`, còn lại `muted`.

**Bảng trượt:** trượt lên từ đáy, góc trên bo 14, nền `plum`. Không mở bảng chồng lên bảng.

**Trống, chờ, lỗi:** một câu nói rõ tình trạng và một việc làm tiếp. Dùng khung chờ tĩnh, không nhấp nháy mạnh.

## 7. Chuyển động

- Chuyển động phải có nghĩa: dây rung khi có tiếng, kim di chuyển theo cao độ, màn hình sáng lên khi chuẩn.
- Thời lượng 180 đến 280 ms, chậm dần về cuối. Không nảy, không lắc, không pháo giấy.
- Không có gì tự chuyển động khi người dùng đang đọc.
- Khoảnh khắc hoàn thành: đổi màu nền một lần trong 280 ms và một rung nhẹ.
- Người dùng bật "Giảm chuyển động" thì hiện ngay trạng thái cuối.

## 8. iPhone và Android

| | iPhone | Android |
|---|---|---|
| Quay lại | Mũi nhọn, vuốt từ mép trái | Mũi tên, cử chỉ quay lại của máy |
| Tên màn hình con | Giữa thanh trên | Trái, cạnh mũi tên |
| Thanh dưới | Cao 56 + vùng an toàn, vạch vàng 3px phía trên | Cao 80 + vùng an toàn, nền `plum` bo tròn sau icon |
| Nút chính | Bo 14 | Bo tròn hai đầu |
| Phản hồi khi chạm | Mờ còn 70% | Gợn sóng `gold` 13% |

Màu, chữ, khoảng cách và nội dung giống nhau trên cả hai. Không vẽ gì dưới tai thỏ, thanh trạng thái hoặc thanh điều hướng của máy.

## 9. Đổi từ mã hiện tại

| Đang có | Đổi thành |
|---|---|
| `.card` bọc mọi nhóm | Bỏ khung, tách bằng khoảng trống 32 |
| `.card` thật sự cần | Nền `plum`, bo 14, không viền |
| `rounded-3xl`, `rounded-2xl`, `rounded-xl` | Bo 14 |
| `rounded-full` trên chữ | Bỏ khung; chỉ giữ ở bộ lọc |
| `bg-gradient-to-*` | Một màu phẳng |
| `backdrop-blur`, bóng đổ | Bỏ |
| `text-gradient` | Chữ `cream` |
| `uppercase` | Viết thường |
| `text-[9px]` đến `text-[11px]`, `text-xs` | 14px, hoặc bỏ nội dung đó |
| `font-bold` trong nội dung | `font-semibold` hoặc thường |
| Màu viết thẳng như `#E2B45B` | Tên màu `gold` |

Lưu ý khi sửa:

- `src/` dùng chung cho web và app. Sửa ở đó thì cả hai cùng đổi; muốn chỉ đổi app thì sửa trong `mobile/`.
- Trong app, `.card`, `.btn`, `.chip`, `.input` và `font-display` được định nghĩa ở `mobile/src/dom/tw.ts`, không lấy từ `globals.css`. Phải sửa cả hai nơi để web và app khớp nhau.
- `font-display` trong app hiện chỉ đổi giãn chữ. Cần nạp Playfair Display ở `mobile/app/_layout.tsx` rồi gán phông tại đây.
- `mobile/src/native/PageTitle.tsx` đang cố định 24px, Be Vietnam Pro. Đổi theo mục 3.
- Lớp `animate-*`, `transition` và `shadow` không có tác dụng trong app. Chuyển động phải làm bằng Reanimated.
- Tên màu `ink` và `night` đổi nghĩa ở nền sáng (`night` thành trắng). Với nền màn hình, dùng giá trị trong mục 2.

## 10. Áp dụng cho từng màn hình

- **Tổng quan:** đưa bài tập hôm nay và nút "Học tiếp" lên đầu. Bốn ô số liệu gộp thành một dòng chữ: "Chuỗi 5 ngày, 8 / 33 bài". Huy hiệu và nhật ký chuyển xuống dưới, dạng danh sách.
- **Lộ trình:** mỗi cấp là một nhóm, số cấp bằng Playfair, bài học là hàng danh sách. Chỉ bài đang học được dùng `gold`. Bài chưa mở dùng `muted`, không làm mờ cả hàng.
- **Lên dây:** tên dây 96px và chỉ báo cao độ chiếm nửa trên. Lời hướng dẫn một câu ngay dưới. Phần hướng dẫn 6 bước và bản đồ thế bấm chuyển vào "Cách lên dây".
- **Luyện tập:** mỗi công cụ là một hàng, tên và một câu mô tả, không có ô icon màu.
- **Hòa tấu:** khuông nhạc và nốt đang kéo là trung tâm. Khi đang phát, ẩn mọi nút trừ tạm dừng, tốc độ và lặp đoạn.
- **Thêm:** danh sách chữ chia nhóm, không dùng lưới icon.

## 11. Kiểm tra trước khi xong

- [ ] Nheo mắt nhìn: vẫn thấy ngay một điểm nhấn.
- [ ] Chỉ có một nút vàng.
- [ ] Bỏ thử từng khung, từng icon; cái nào bỏ đi vẫn hiểu thì bỏ.
- [ ] Không còn chuyển màu, bóng, kính mờ, emoji, chữ viết hoa cả dòng.
- [ ] Không quá 4 cỡ chữ, không chữ nào dưới 14px ngoài thanh dưới.
- [ ] Tương phản chữ từ 4,5:1, chữ từ 24px từ 3:1, ở cả nền tối và nền sáng.
- [ ] Vùng bấm từ 48 × 48.
- [ ] Đúng ở 320px và 412px rộng, cỡ chữ hệ thống 1,3 lần, cả tiếng Việt và tiếng Anh.
- [ ] Đã xem trên một iPhone và một máy Android thật.
