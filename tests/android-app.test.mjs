import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { ANDROID_APK, ANDROID_MIN, ANDROID_PACKAGE, ANDROID_VERSION, assetLinks } from "../src/lib/android-app.ts";

const read = (p) => readFile(new URL(`../android/app/${p}`, import.meta.url), "utf8");
const certs = (extra) => assetLinks(extra)[0].target.sha256_cert_fingerprints;

test("assetlinks: luôn có khóa phát hành, nhận thêm khóa của Google Play và bỏ giá trị sai", () => {
  assert.equal(certs(undefined).length, 1);
  const play = Array(32).fill("ab").join(":");
  assert.deepEqual(certs(` ${play} , rác, ${play}`), [certs("")[0], play.toUpperCase()]);
});

test("mã ứng dụng và tên miền khớp giữa trang web và dự án Android", async () => {
  const [gradle, shortcuts] = await Promise.all([read("build.gradle.kts"), read("src/main/res/xml/shortcuts.xml")]);
  assert.match(gradle, new RegExp(`applicationId = "${ANDROID_PACKAGE}"`));
  const host = /val host = "([^"]+)"/.exec(gradle)[1];
  for (const [, url] of shortcuts.matchAll(/android:data="([^"]+)"/g)) assert.equal(new URL(url).host, host);
  for (const [, pkg] of shortcuts.matchAll(/android:targetPackage="([^"]+)"/g)) assert.equal(pkg, ANDROID_PACKAGE);
});

test("trang tải ứng dụng: phiên bản khớp dự án Android, APK nằm ở GitHub chứ không nằm trong gói web", async () => {
  const gradle = await read("build.gradle.kts");
  assert.equal(/versionName = "([^"]+)"/.exec(gradle)[1], ANDROID_VERSION);
  assert.equal(/minSdk = (\d+)/.exec(gradle)[1], "26");
  assert.equal(ANDROID_MIN, "8.0"); // API 26
  assert.ok(ANDROID_APK.startsWith("https://github.com/") && ANDROID_APK.endsWith(`/android-v${ANDROID_VERSION}/violit-${ANDROID_VERSION}.apk`));
  const files = await readdir(new URL("../public", import.meta.url), { recursive: true });
  assert.deepEqual(files.filter((f) => /\.(apk|aab)$/i.test(f)), []);
});

test("liên kết sâu không nhận /login, kẻo đăng nhập Google bằng Chrome bị kéo sang ứng dụng giữa chừng", async () => {
  const manifest = await read("src/main/AndroidManifest.xml");
  const paths = [...manifest.matchAll(/android:pathPrefix="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(paths.length > 0);
  for (const p of ["/login", "/admin", "/consent/x", "/guardian/x", "/api/x"]) assert.ok(!paths.some((prefix) => p.startsWith(prefix)), p);
});
