/** Bản native dùng chung mã ứng dụng và khóa ký với bản TWA cũ (thư mục ../android), nên cài đè lên được. */
/**
 * Mã dự án trên expo.dev, nơi chứa các bản cập nhật nội dung. Để trống thì ứng dụng không tìm bản cập nhật.
 * Bản dựng để thử với máy chủ ở máy này cũng không tìm, kẻo nội dung thật đè lên bản đang thử.
 */
const EAS_PROJECT = "bfecb1a3-9647-4e36-a24f-89b331e71908";
/** VIOLIT_STORE=1: bản nộp lên cửa hàng. Kênh riêng để mã trong ứng dụng biết mà không mời tải APK; nội dung vẫn chung nhánh production. */
const channel = process.env.VIOLIT_STORE ? "store" : "production";
const updating = !!EAS_PROJECT && !process.env.EXPO_PUBLIC_SITE;

module.exports = {
  name: "Violit",
  slug: "violit",
  owner: "vigebitinc",
  version: "2.0.2",
  scheme: "violit",
  platforms: ["ios", "android"], // không có bản web: thiếu dòng này thì lệnh publish-update báo lỗi
  // Bản cập nhật chỉ tới các máy có cùng `version`. Thêm thư viện hệ thống hay quyền mới thì phải tăng `version` và phát hành bản cài mới
  runtimeVersion: { policy: "appVersion" },
  updates: {
    enabled: updating,
    ...(updating ? { url: `https://u.expo.dev/${EAS_PROJECT}`, requestHeaders: { "expo-channel-name": channel } } : {}),
    checkAutomatically: "ON_LOAD",
    fallbackToCacheTimeout: 0, // mở ngay bản đang có, tải bản mới ở nền
  },
  ...(EAS_PROJECT ? { extra: { eas: { projectId: EAS_PROJECT } } } : {}),
  orientation: "default",
  icon: "./assets/icon.png",
  userInterfaceStyle: "dark",
  backgroundColor: "#171020",
  ios: {
    bundleIdentifier: "app.vigebit.violin",
    buildNumber: "4", // tăng thêm 1 mỗi lần phát hành
    icon: "./assets/icon-ios.png",
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      // Phải khớp với phần App Privacy khai trên App Store Connect (docs/STORE.md)
      NSPrivacyCollectedDataTypes: ["EmailAddress", "Name", "UserID", "PhotosorVideos", "AudioData", "OtherUserContent", "ProductInteraction"].map((t) => ({
        NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${t}`,
        NSPrivacyCollectedDataTypeLinked: true,
        NSPrivacyCollectedDataTypeTracking: false,
        NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
      })),
      NSPrivacyAccessedAPITypes: Object.entries({ UserDefaults: ["CA92.1"], FileTimestamp: ["C617.1", "0A2A.1", "3B52.1"], SystemBootTime: ["35F9.1"], DiskSpace: ["85F4.1", "E174.1"] }).map(([k, reasons]) => ({
        NSPrivacyAccessedAPIType: `NSPrivacyAccessedAPICategory${k}`,
        NSPrivacyAccessedAPITypeReasons: reasons,
      })),
    },
    infoPlist: { NSCameraUsageDescription: "Violit uses the camera to check your playing posture. The picture never leaves your device.", CFBundleDevelopmentRegion: "en", CFBundleAllowMixedLocalizations: true, NSAppTransportSecurity: { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: true } },
  },
  locales: { vi: { ios: { NSCameraUsageDescription: "Violit dùng camera để xem tư thế kéo đàn. Hình ảnh không rời khỏi máy.", NSMicrophoneUsageDescription: "Violit nghe tiếng đàn để đo cao độ và nhịp." } } },
  android: {
    package: "app.vigebit.violin",
    versionCode: 4, // tăng thêm 1 mỗi lần phát hành
    adaptiveIcon: { foregroundImage: "./assets/adaptive.png", backgroundColor: "#171020" },
    permissions: ["android.permission.RECORD_AUDIO", "android.permission.MODIFY_AUDIO_SETTINGS", "android.permission.CAMERA"],
    blockedPermissions: ["android.permission.SYSTEM_ALERT_WINDOW", "android.permission.READ_EXTERNAL_STORAGE", "android.permission.WRITE_EXTERNAL_STORAGE",
      // Thư viện tự thêm mà Violit không dùng: vân tay, số đếm trên biểu tượng của từng hãng máy
      "android.permission.USE_BIOMETRIC", "android.permission.USE_FINGERPRINT", "android.permission.READ_APP_BADGE", "com.sec.android.provider.badge.permission.READ", "com.sec.android.provider.badge.permission.WRITE",
      "com.htc.launcher.permission.READ_SETTINGS", "com.htc.launcher.permission.UPDATE_SHORTCUT", "com.sonyericsson.home.permission.BROADCAST_BADGE", "com.sonymobile.home.permission.PROVIDER_INSERT_BADGE",
      "com.anddoes.launcher.permission.UPDATE_COUNT", "com.majeur.launcher.permission.UPDATE_BADGE", "com.huawei.android.launcher.permission.CHANGE_BADGE", "com.huawei.android.launcher.permission.READ_SETTINGS",
      "com.huawei.android.launcher.permission.WRITE_SETTINGS", "com.oppo.launcher.permission.READ_SETTINGS", "com.oppo.launcher.permission.WRITE_SETTINGS", "me.everything.badger.permission.BADGE_COUNT_READ", "me.everything.badger.permission.BADGE_COUNT_WRITE"],
    allowBackup: false,
  },
  experiments: { tsconfigPaths: false }, // metro.config.js tự lo đường dẫn; tsconfig chỉ dùng để kiểm kiểu
  plugins: [
    ["expo-router", { root: "./app" }],
    ["expo-secure-store", { faceIDPermission: false }],
    "expo-sqlite",
    "expo-localization",
    "expo-web-browser",
    ["expo-splash-screen", { image: "./assets/adaptive.png", backgroundColor: "#171020", imageWidth: 200 }],
    ["expo-notifications", { color: "#CFA55B", enableRemoteNotifications: false }],
    ["react-native-audio-api", { iosBackgroundMode: true, iosMicrophonePermission: "Violit listens to your violin to measure pitch and rhythm.", androidForegroundService: false, androidPermissions: [], enableFFmpeg: false }],
    ["expo-build-properties", { android: { ndkVersion: "28.2.13676358", minSdkVersion: 26, usesCleartextTraffic: (process.env.EXPO_PUBLIC_SITE ?? "").startsWith("http:"), // chỉ khi thử với máy chủ ở máy này
      enableMinifyInReleaseBuilds: true, enableShrinkResourcesInReleaseBuilds: true,
      // Các lớp này được tạo bằng tên lúc chạy nên không được lược bỏ
      extraProguardRules: "-keep class * extends expo.modules.kotlin.views.ExpoView { <init>(...); }\n-keep class expo.modules.gl.** { *; }\n-keep class com.swmansion.audioapi.** { *; }" } }],
    "./plugins/with-signing",
    "./plugins/with-optional-hardware",
    "./plugins/with-short-paths",
  ],
};
