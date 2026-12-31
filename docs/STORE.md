# Đưa Violit lên App Store và Google Play

Quy định đối chiếu ngày 31/12/2026. Trước khi nộp nên xem lại các trang nguồn ở cuối.

## 1. Bạn cần làm khi có tài khoản

| Việc | Google Play | App Store |
|---|---|---|
| Phí | 25 USD, trả một lần | 99 USD mỗi năm |
| Tài khoản cá nhân | Có thể phải gửi giấy tờ tùy thân. Phải có 12 người thử liên tục 14 ngày rồi mới xin phát hành được | Tên người bán hiện trên App Store là tên thật của bạn |
| Tài khoản tổ chức | Cần mã D-U-N-S, xin có thể mất tới 30 ngày. Trang quy định 12 người thử chỉ nói tới tài khoản cá nhân | Cần mã D-U-N-S và tên pháp nhân |

Nếu có công ty, nên xin mã D-U-N-S ngay trong tuần này vì đây là bước lâu nhất.

Sau khi có tài khoản:

1. **Google Play:** tạo ứng dụng `app.vigebit.violin`. Ở phần Play App Signing, tải lên khóa ký đang dùng thay vì để Google tạo khóa mới. Khác khóa thì người đang dùng bản APK phải gỡ ra cài lại.
2. **App Store:** tạo ứng dụng với bundle ID `app.vigebit.violin`, tạo chứng chỉ phân phối và khóa App Store Connect API để GitHub tự ký và tải bản lên.
3. **EU (App Store):** khai có phải là nhà kinh doanh (trader) theo luật DSA. Không khai thì ứng dụng không hiện ở châu Âu.
4. **Người duyệt:** đặt biến `REVIEW_LOGIN_CODE` trên máy chủ, từ 10 ký tự, rồi điền vào phần đăng nhập thử (mục 5).
5. Đọc lại Điều khoản sử dụng và Quyền riêng tư. Đây là bản soạn theo cách Violit hoạt động, chưa được luật sư xem.

## 2. Tình trạng ứng dụng

| Yêu cầu | Tình trạng |
|---|---|
| Android nhắm API 36 trở lên | Đạt (API 36) |
| Hỗ trợ trang nhớ 16 KB | Đạt (đã đo mọi thư viện 64-bit) |
| Gói AAB | `VIOLIT_STORE=1 ./build.sh arm64-v8a,armeabi-v7a bundleRelease` |
| Không mời cài APK ngoài Google Play | Bản `VIOLIT_STORE=1` không bao giờ nhắc tới APK |
| Quyền thừa trên Android | Đã bỏ vân tay và số đếm biểu tượng |
| iOS dựng bằng Xcode 26 trở lên | Đạt (Xcode 26.6) |
| Bản khai quyền riêng tư iOS | Đã khai dữ liệu thu thập và API |
| Đăng nhập Apple cạnh đăng nhập Google | Có |
| Xóa tài khoản trong ứng dụng | Có: Hồ sơ → Dữ liệu. Báo Apple hủy quyền đăng nhập |
| Trang web xóa tài khoản | https://violin.vigebit.app/xoa-tai-khoan |
| Báo cáo, chặn, lọc nội dung | Có trong hòa tấu từ xa và bảng xếp hạng |
| Điều khoản sử dụng | https://violin.vigebit.app/dieu-khoan |
| Quyền riêng tư | https://violin.vigebit.app/quyen-rieng-tu |
| Mua hàng trong ứng dụng | Không có. Ứng dụng không được dẫn tới trang giá của web |

## 3. Khai dữ liệu

Dùng cho **Data safety** (Google) và **App Privacy** (Apple). Tất cả gắn với tài khoản, chỉ để ứng dụng hoạt động, không dùng để theo dõi hay quảng cáo, có mã hóa khi truyền, người dùng yêu cầu xóa được.

| Dữ liệu | Google | Apple | Bắt buộc |
|---|---|---|---|
| Email | Email address | Email Address | Có |
| Tên hiển thị | Name | Name | Có |
| Mã người dùng | User IDs | User ID | Có |
| Ảnh đại diện | Photos | Photos or Videos | Không |
| Bản ghi âm đã lưu | Voice or sound recordings | Audio Data | Không |
| Bình luận, giới thiệu, thành phố, ghi chú | Other user-generated content | Other User Content | Không |
| Bài học, điểm, thời gian tập | App interactions | Product Interaction | Có |

Không khai camera: hình được xử lý trên máy và không gửi đi. Nếu thêm công cụ đo lường hay báo lỗi thì phải cập nhật bảng này, trang quyền riêng tư và `privacyManifests` trong `mobile/app.config.js`.

## 4. Xếp hạng tuổi và đối tượng

- Có nội dung người dùng và có người dùng trao đổi với nhau: chọn **Có**. Có báo cáo, chặn và gỡ nội dung: chọn **Có**.
- Bạo lực, tình dục, cờ bạc, chất kích thích, mua hàng, quảng cáo, chia sẻ vị trí: **Không**.
- Đối tượng trên Google Play: nên chọn **từ 13 tuổi**. Chọn dưới 13 tuổi thì phải theo thêm chính sách Gia đình. Không chọn mục Kids trên App Store.
- Trên App Store không dùng câu "for kids" hay "cho trẻ em" trong tên và mô tả.

## 5. Ghi chú cho người duyệt

Đăng nhập: bấm Sign in, nhập `appreview@violin.vigebit.app`, bấm Send sign-in code, rồi nhập mã trong `REVIEW_LOGIN_CODE`. Không có email nào được gửi. Đường này tắt khi chưa đặt biến.

> Violit teaches violin. The microphone measures pitch and rhythm on the device; audio is uploaded only when the user saves a recording. The camera is used only for the posture check and pictures never leave the device. Background audio lets users keep listening to an ensemble piece or the metronome with the screen off. Account deletion: More → Profile → Data. Reporting and blocking: More → Remote Ensemble → a project → Comments or Settings. The app updates its JavaScript content over the air for fixes; it never changes its main purpose. There are no purchases.

Trước khi nộp, đăng nhập tài khoản duyệt và tạo sẵn một dự án hòa tấu có vài bình luận để người duyệt thấy nút Báo cáo và Chặn.

## 6. Nội dung trang cửa hàng

**Tên (tối đa 30 ký tự):** Violit: Learn Violin

**Phụ đề App Store / mô tả ngắn Google Play:** Lessons, tuner and ensemble · Lessons, a tuner and a play-along ensemble for violin

**Mô tả (tiếng Anh):**

> Learn violin step by step and play along with your own ensemble.
>
> - Eight levels of lessons, from holding the bow to advanced pieces
> - Hundreds of classical and folk pieces with fingerings and bowings
> - A play-along ensemble of violin, viola, cello and piano at any tempo
> - A tuner and metronome that work offline
> - Pitch and rhythm feedback while you play
> - A daily practice plan, reminders and progress
>
> Free, in English and Vietnamese.

**Mô tả (tiếng Việt):**

> Học violin từng bước và hòa tấu cùng dàn nhạc của riêng bạn.
>
> - Giáo trình 8 cấp độ, từ cách cầm vĩ tới các tác phẩm nâng cao
> - Hàng trăm bản nhạc cổ điển và dân ca có ngón bấm, ký hiệu vĩ
> - Dàn nhạc violin, viola, cello và piano chơi cùng ở tốc độ bạn chọn
> - Máy lên dây và máy đếm nhịp dùng được khi không có mạng
> - Nhận xét cao độ và nhịp ngay khi bạn chơi
> - Kế hoạch tập mỗi ngày, nhắc tập và theo dõi tiến bộ
>
> Miễn phí, tiếng Anh và tiếng Việt.

**Danh mục:** Music (hoặc Education). **Hỗ trợ:** info@vigebit.com

**Hình cần có**

| Cửa hàng | Hình | Kích thước |
|---|---|---|
| Google Play | Biểu tượng | 512 × 512, PNG |
| Google Play | Ảnh bìa | 1024 × 500 |
| Google Play | Màn hình điện thoại, 2 tới 8 ảnh | mỗi cạnh 320 tới 3840 px |
| App Store | Màn hình iPhone, tối đa 10 ảnh | 1179 × 2556 hoặc 1206 × 2622 |
| App Store | Màn hình iPad 13 inch, bắt buộc vì ứng dụng chạy trên iPad | 2064 × 2752 hoặc 2048 × 2732 |

## 7. Phát hành

1. Tăng `version`, `versionCode`, `buildNumber` trong `mobile/app.config.js` và số bản trong `src/lib/android-app.ts`.
2. Một lần duy nhất: tạo kênh cập nhật `store` trên expo.dev và trỏ nó tới nhánh `production`. Khi đó `npm run publish-update` tới cả bản cửa hàng lẫn bản APK.
3. Google Play: dựng AAB như ở mục 2, đưa vào Closed testing trước.
4. App Store: tải bản dựng lên TestFlight trước, thử trên máy thật rồi mới gửi duyệt.
5. Cập nhật qua mạng chỉ dùng để sửa lỗi và thêm nội dung. Tính năng lớn thì gửi bản mới qua cửa hàng.

## Nguồn

- Google: [target API](https://support.google.com/googleplay/android-developer/answer/11926878), [người thử](https://support.google.com/googleplay/android-developer/answer/14151465), [đăng ký](https://support.google.com/googleplay/android-developer/answer/6112435), [D-U-N-S](https://support.google.com/googleplay/android-developer/answer/13628312), [16 KB](https://developer.android.com/guide/practices/page-sizes), [xóa tài khoản](https://support.google.com/googleplay/android-developer/answer/13327111), [cập nhật ngoài Play](https://support.google.com/googleplay/android-developer/answer/9888379), [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469), [hình ảnh](https://support.google.com/googleplay/android-developer/answer/9866151)
- Apple: [quy định duyệt](https://developer.apple.com/app-store/review/guidelines/), [yêu cầu sắp tới](https://developer.apple.com/news/upcoming-requirements/), [xóa tài khoản](https://developer.apple.com/support/offering-account-deletion-in-your-app/), [xếp hạng tuổi](https://developer.apple.com/help/app-store-connect/reference/age-ratings), [ảnh màn hình](https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications), [đăng ký](https://developer.apple.com/programs/enroll/)
