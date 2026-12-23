import assert from "node:assert/strict";
import { test } from "node:test";
import { googleVerificationFrom } from "@/lib/site-verification";

const A = "abcDEF123_-abcDEF123_-abcDEF123_-abcDEF1234";
const B = "zyxWVU987_-zyxWVU987_-zyxWVU987_-zyxWVU9876";

test("nhận mã trần, nguyên thẻ meta và nhiều mã", () => {
  assert.deepEqual(googleVerificationFrom(` ${A} `), [A]);
  assert.deepEqual(googleVerificationFrom(`<meta name="google-site-verification" content="${A}" />`), [A]);
  assert.deepEqual(googleVerificationFrom(`${A}, ${B},${A}`), [A, B]);
});

test("bỏ qua giá trị trống hoặc sai dạng", () => {
  for (const v of [undefined, "", " , ", "ngắn", `${A}"><script>`]) assert.deepEqual(googleVerificationFrom(v), []);
});
