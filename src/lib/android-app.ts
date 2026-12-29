/** Ứng dụng Android (thư mục android/). Đổi ở đây thì phải đổi cả android/app/build.gradle.kts. */
export const ANDROID_PACKAGE = "app.vigebit.violin";

/** Bản APK cho người dùng tải thẳng. Đặt ở GitHub Releases vì Vigebit không nhận tệp chạy được trong gói web. */
export const ANDROID_VERSION = "1.0.0";
export const ANDROID_APK = `https://github.com/mvtctn/violin/releases/download/android-v${ANDROID_VERSION}/violit-${ANDROID_VERSION}.apk`;
export const ANDROID_MIN = "8.0";

/** Dấu vân tay SHA-256 của khóa ký bản phát hành. Đây là thông tin công khai, có sẵn trong mọi tệp APK. */
const RELEASE_CERT = "55:85:AB:5B:38:AD:4A:1A:76:D5:DC:B2:E2:8E:A4:F0:4B:1B:D5:A5:71:41:63:F9:F4:7C:61:EE:EA:36:DE:02";

/**
 * Nội dung /.well-known/assetlinks.json: xác nhận trang web tin ứng dụng này. Thiếu nó thì ứng dụng hiện thanh địa chỉ của Chrome.
 * `extra` là các dấu vân tay thêm, cách nhau bằng dấu phẩy: Google Play ký lại ứng dụng bằng khóa riêng của Play.
 */
export function assetLinks(extra: string | undefined) {
  const certs = (extra ?? "").split(",").map((c) => c.trim().toUpperCase());
  const valid = certs.filter((c) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(c));
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: [...new Set([RELEASE_CERT, ...valid])] },
    },
  ];
}
