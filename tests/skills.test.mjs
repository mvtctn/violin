import test from "node:test";
import assert from "node:assert/strict";
import { addDays, parseSkill, review, reviewBars, SKILL_KEY, songForSkill } from "../src/lib/skills.ts";
import { clickOnset, settleDelay } from "../src/lib/audio/mic-delay.ts";

const D = "2026-12-23";
const row = (o = {}) => ({ skill_key: "finger:A:2", accuracy: 60, attempts: 3, ease_factor: 2.5, interval_days: 3, next_review_date: D, ...o });

test("lịch ôn: tốt thì giãn ra, kém thì ngày mai ôn lại, tập thêm trước hạn không đẩy lịch", () => {
  assert.equal(review(undefined, "rhythm", 95, D).next_review_date, "2026-12-24");
  assert.ok(review(row(), "finger:A:2", 95, D).interval_days >= 7);
  assert.deepEqual([review(row({ interval_days: 20 }), "finger:A:2", 40, D).interval_days, review(row(), "finger:A:2", 40, D).accuracy], [1, 54]);
  const early = review(row({ next_review_date: "2026-12-30" }), "finger:A:2", 95, D);
  assert.deepEqual([early.interval_days, early.next_review_date, early.attempts], [3, "2026-12-30", 4]);
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
});

test("đoạn yếu: chấm lại đoạn cũ, bỏ đoạn đã thuộc, không lưu đoạn đè nhau", () => {
  const bars = Array.from({ length: 12 }, (_, bar) => ({ bar, score: bar === 4 || bar === 5 ? 95 : bar >= 8 ? 40 : 80 }));
  const rows = [row({ skill_key: "bar:minuet:4-5" }), row({ skill_key: "bar:minuet:8-9" }), row({ skill_key: "bar:minuet:20-21" }), row()];
  const r = reviewBars(rows, "minuet", bars, [{ from: 9, to: 10 }, { from: 11, to: 11 }], D);
  assert.deepEqual(r.drop, ["bar:minuet:4-5"]);
  assert.deepEqual(r.save.map((x) => x.skill_key), ["bar:minuet:8-9", "bar:minuet:11-11"]);
  assert.equal(r.save[0].accuracy, 54);
});

test("mã kỹ năng lạ bị từ chối", () => {
  for (const k of ["finger:X:1", "bar:a%:1-2", "bar:a:1", "", "rhythm2"]) assert.ok(!SKILL_KEY.test(k), k);
  assert.equal(parseSkill("bar:a:5-2"), null);
  assert.deepEqual(parseSkill("finger:E:1l"), { kind: "finger", string: 3, finger: 1, low: true });
});

test("gợi ý bài dễ nhất dùng nhiều ngón đang yếu", () => {
  const s = (id, difficulty, n) => ({ id, difficulty, measures: [{ c: "A", n }] });
  const songs = [s("kho", "Nâng cao", "C#5:1 ".repeat(20)), s("it", "Cơ bản", "A4:1 ".repeat(200) + "C#5:1 ".repeat(6)), s("vua", "Sơ cấp", "C#5:1 A4:1 ".repeat(8))];
  assert.equal(songForSkill(songs, "finger:A:2").id, "vua");
  assert.equal(songForSkill(songs, "finger:G:3"), null);
});

test("đo độ trễ: tìm đúng tiếng gõ trong nền ồn, bỏ kết quả không khớp nhau", () => {
  const sr = 48000;
  const buf = Float32Array.from({ length: sr / 2 }, (_, i) => Math.sin(i * 12.9898) * 0.004);
  for (let i = 0; i < 2000; i++) buf[9000 + i] += 0.2 * Math.exp(-i / 400) * Math.cos(i * 0.2);
  assert.ok(Math.abs(clickOnset(buf, 4800) - 9000) < 20);
  assert.equal(clickOnset(new Float32Array(sr / 2), 4800), -1);
  assert.equal(settleDelay([0.15, 0.152, 0.149, 0.3, 0.151]), 0.151);
  assert.equal(settleDelay([0.1, 0.2, 0.3, 0.4, 0.5]), null);
  assert.equal(settleDelay([0.1, 0.1]), null);
});
