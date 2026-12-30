import assert from "node:assert/strict";
import { test } from "node:test";
import { ANDROID_APK, ANDROID_VERSION } from "../src/lib/android-app.ts";
import { isNewer, newerApk } from "../src/lib/app-version.ts";

test("so phiên bản theo số, không theo chữ", () => {
  assert.ok(isNewer("2.0.10", "2.0.9") && isNewer("2.1", "2.0.9") && isNewer("3.0.0", "2.9.9"));
  assert.ok(!isNewer("2.0.1", "2.0.1") && !isNewer("2.0.0", "2.0.1") && !isNewer("2.0", "2.0.0"));
  assert.ok(!isNewer("abc", "1.0") && !isNewer("2.0.0", ""));
});

test("chỉ mời tải bản mới hơn, từ đúng kho phát hành", () => {
  const raw = { android: { version: ANDROID_VERSION, url: ANDROID_APK } };
  assert.deepEqual(newerApk(raw, "1.0.0"), raw.android);
  assert.equal(newerApk(raw, ANDROID_VERSION), null);
  assert.equal(newerApk({ android: { version: "99.0.0", url: "https://example.com/a.apk" } }, "1.0.0"), null);
  for (const bad of [null, {}, { android: {} }, { android: { version: 3, url: 1 } }]) assert.equal(newerApk(bad, "1.0.0"), null);
});
