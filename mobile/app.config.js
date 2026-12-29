/** Bản native dùng chung mã ứng dụng và khóa ký với bản TWA cũ (thư mục ../android), nên cài đè lên được. */
module.exports = {
  name: "Violit",
  slug: "violit",
  version: "2.0.0",
  scheme: "violit",
  orientation: "default",
  icon: "./assets/icon.png",
  userInterfaceStyle: "dark",
  backgroundColor: "#171020",
  ios: { bundleIdentifier: "app.vigebit.violin", supportsTablet: true, infoPlist: { NSCameraUsageDescription: "Violit dùng camera để xem tư thế kéo đàn. Hình ảnh không rời khỏi máy." } },
  android: {
    package: "app.vigebit.violin",
    versionCode: 2, // tăng thêm 1 mỗi lần phát hành
    adaptiveIcon: { foregroundImage: "./assets/adaptive.png", backgroundColor: "#171020" },
    permissions: ["android.permission.RECORD_AUDIO", "android.permission.MODIFY_AUDIO_SETTINGS", "android.permission.CAMERA"],
    blockedPermissions: ["android.permission.SYSTEM_ALERT_WINDOW", "android.permission.READ_EXTERNAL_STORAGE", "android.permission.WRITE_EXTERNAL_STORAGE"],
    allowBackup: false,
  },
  experiments: { tsconfigPaths: false }, // metro.config.js tự lo đường dẫn; tsconfig chỉ dùng để kiểm kiểu
  plugins: [
    ["expo-router", { root: "./app" }],
    "expo-secure-store",
    "expo-sqlite",
    "expo-localization",
    "expo-web-browser",
    ["expo-splash-screen", { image: "./assets/adaptive.png", backgroundColor: "#171020", imageWidth: 200 }],
    ["expo-notifications", { color: "#CFA55B" }],
    ["react-native-audio-api", { iosBackgroundMode: true, iosMicrophonePermission: "Violit nghe tiếng đàn để đo cao độ và nhịp.", androidForegroundService: false, androidPermissions: [], enableFFmpeg: false }],
    ["expo-build-properties", { android: { ndkVersion: "28.2.13676358", minSdkVersion: 26, usesCleartextTraffic: (process.env.EXPO_PUBLIC_SITE ?? "").startsWith("http:"), // chỉ khi thử với máy chủ ở máy này
      enableMinifyInReleaseBuilds: true, enableShrinkResourcesInReleaseBuilds: true,
      // Các lớp này được tạo bằng tên lúc chạy nên không được lược bỏ
      extraProguardRules: "-keep class * extends expo.modules.kotlin.views.ExpoView { <init>(...); }\n-keep class expo.modules.gl.** { *; }\n-keep class com.swmansion.audioapi.** { *; }" } }],
    "./plugins/with-signing",
    "./plugins/with-short-paths",
  ],
};
