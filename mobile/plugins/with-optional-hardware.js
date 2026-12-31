const { withAndroidManifest } = require("expo/config-plugins");

/** Quyền camera và micro khiến Google Play ẩn ứng dụng trên máy thiếu phần cứng đó. Khai là không bắt buộc. */
const OPTIONAL = ["android.hardware.camera", "android.hardware.camera.autofocus", "android.hardware.microphone"];

module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const m = c.modResults.manifest;
    const kept = (m["uses-feature"] ?? []).filter((f) => !OPTIONAL.includes(f.$["android:name"]));
    m["uses-feature"] = [...kept, ...OPTIONAL.map((name) => ({ $: { "android:name": name, "android:required": "false" } }))];
    return c;
  });
