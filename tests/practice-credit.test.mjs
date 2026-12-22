import assert from "node:assert/strict";
import test from "node:test";
import { creditMinutes, GRACE_MINUTES } from "../src/lib/practice-credit.ts";

const MIN = 60_000;
/** Gửi liên tiếp các buổi [phút trôi qua kể từ lần trước, số phút khai], trả về số phút được ghi. */
function run(claims) {
  const log = [];
  let now = 0;
  return claims.map(([gap, m]) => {
    now += gap * MIN;
    const c = creditMinutes(log, now, m);
    if (c) log.unshift({ at: now, minutes: c });
    return c;
  });
}

test("buổi tập bình thường được ghi đủ", () => {
  assert.deepEqual(run([[0, 30], [30, 30], [45, 45], [600, 60]]), [30, 30, 45, 60]);
});

test("gửi lặp không vượt quá phần dư", () => {
  const first = 240;
  const total = run(Array.from({ length: 50 }, () => [0, 240])).reduce((a, b) => a + b, 0);
  assert.equal(total, first + GRACE_MINUTES);
  const ones = run(Array.from({ length: 200 }, () => [0, 1])).reduce((a, b) => a + b, 0);
  assert.equal(ones, 1 + GRACE_MINUTES);
});

test("lên dây và đánh dấu kỹ thuật giữa buổi bấm giờ vẫn được ghi", () => {
  assert.deepEqual(run([[0, 2], [5, 5], [5, 5]]), [2, 5, 5]);
});
