# Ứng dụng Android

Có hai bản, cùng mã ứng dụng và cùng khóa ký nên bản mới cài đè lên bản cũ:

- **2.x, native** (`mobile/`): React Native, dùng chung cho Android và iPhone.
- **1.x, vỏ web** (`android/`): bản cũ, giữ lại để tham khảo. Đừng phát hành tiếp: `versionCode` thấp hơn nên không cài đè được lên 2.x.

## Bản native (`mobile/`)

Màn hình, bài học và phần chấm điểm lấy thẳng từ `src/`; `mobile/src/dom` vẽ chúng bằng thành phần native của máy, `mobile/src/polyfill.ts` nối API trình duyệt vào âm thanh, micro và mạng của máy. Sửa `src/` thì phải build lại ứng dụng mới có.

| Phần | Cách chạy |
|---|---|
| Đăng nhập | Mở trình duyệt của máy tới `/ung-dung/dang-nhap`, đổi mã một lần lấy phiên (`/api/auth/app-token`) |
| Huấn luyện tư thế, phòng Live | Trang web nhúng trong ứng dụng, vì cần nhận diện tư thế và WebRTC |
| Lớp học, giáo viên | Mở trên trình duyệt |
| Nhắc lịch tập | Máy tự báo, không cần mạng |

Tên màn hình nằm ở `mobile/src/ui/titles.ts`, mỗi màn một tên ngắn dùng chung cho thanh trên, menu và đầu trang. Tên phải vừa một dòng.

Build (Git Bash, công cụ ở `E:/android-tools`):

```bash
cd mobile && npm ci && bash build.sh arm64-v8a,armeabi-v7a
```

APK nằm ở `E:/vb/mobile/android/app/build/outputs/apk/release/app-release.apk`. Thêm `EXPO_PUBLIC_SITE=http://localhost:3000` và `x86_64` để thử trên máy ảo; bản phát hành **không** đặt biến này.

Mỗi lần phát hành: tăng `version` và `versionCode` trong `mobile/app.config.js`, **deploy trang web trước** (ứng dụng gọi API mới), rồi sửa `ANDROID_VERSION` trong `src/lib/android-app.ts` và làm bước 2, 3 ở mục Build bên dưới.

## Bản vỏ web (`android/`)

Thư mục `android/` là vỏ [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity): mở https://violin.vigebit.app toàn màn hình bằng Chrome của máy. Trang web lên bản mới thì ứng dụng có ngay, không phải build lại.

Không dùng WebView (Capacitor, Cordova) vì Google chặn đăng nhập trong WebView. TWA còn dùng chung phiên đăng nhập, service worker và thông báo đẩy với Chrome.

| Mục | Giá trị |
|---|---|
| Mã ứng dụng | `app.vigebit.violin` (không đổi được sau khi lên Google Play) |
| Android tối thiểu | 8.0 (API 26) |
| Khóa ký | ngoài kho mã, đường dẫn ghi trong `android/local.properties` |

## Chuẩn bị máy

Cần JDK 21 và Android SDK (platform 36, build-tools 36). Tạo `android/local.properties`:

```properties
sdk.dir=E\:/android-tools/sdk
violit.signing=E\:/android-tools/keys/keystore.properties
```

`keystore.properties` có bốn dòng: `storeFile`, `storePassword`, `keyAlias`, `keyPassword`. **Sao lưu thư mục khóa.** Mất khóa thì ứng dụng đã cài từ APK không cập nhật được nữa.

## Build

```powershell
$env:JAVA_HOME = "E:\android-tools\jdk"
```
```powershell
android\gradlew.bat -p android assembleRelease bundleRelease
```

- APK để cài trực tiếp: `android/app/build/outputs/apk/release/app-release.apk`
- AAB để tải lên Google Play: `android/app/build/outputs/bundle/release/app-release.aab`

Mỗi lần phát hành:

1. Tăng `versionCode` và `versionName` trong `android/app/build.gradle.kts`, sửa `ANDROID_VERSION` trong `src/lib/android-app.ts`.
2. Build, chép APK thành `violit-<phiên bản>.apk`, rồi tạo bản phát hành trên GitHub. Trang `/tai-app` tải từ đây; không đặt APK trong `public/` vì Vigebit không nhận tệp chạy được.
   ```powershell
   gh release create android-v<phiên bản> violit-<phiên bản>.apk --title "Violit Android <phiên bản>"
   ```
3. Deploy trang web sau khi link tải đã chạy.

## Bỏ thanh địa chỉ

Ứng dụng chỉ toàn màn hình khi trang web xác nhận nó qua `/.well-known/assetlinks.json` (mã ở `src/lib/android-app.ts`). Vì vậy phải **deploy trang web trước** khi phát APK. Chưa deploy thì ứng dụng vẫn chạy nhưng có thanh địa chỉ.

Google Play ký lại ứng dụng bằng khóa riêng. Sau khi tạo ứng dụng trên Play Console, chép dấu vân tay SHA-256 của "App signing key certificate" vào biến môi trường `ANDROID_CERT_SHA256` trên Vigebit.

Bản debug ký bằng khóa khác nên luôn có thanh địa chỉ.

## Liên kết sâu

Danh sách đường dẫn mở trong ứng dụng nằm ở `AndroidManifest.xml`. Không thêm `/login`: người đang đăng nhập Google bằng Chrome sẽ bị kéo sang ứng dụng giữa chừng và mất mã đăng nhập.

## Biểu tượng

Sinh từ `src/lib/brand.ts`. Đổi logo thì chạy lại:

```powershell
node scripts/build-android-icons.mjs
```
