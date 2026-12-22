import test from "node:test";
import assert from "node:assert/strict";
import { statsAfterSeek } from "../src/lib/audio/score-stats.ts";

const notes = Array.from({ length: 6 }, (_, i) => ({ t: i, dur: 1 }));
const played = notes.map(() => ({ match: 5, octave: 0, total: 5, skipped: false }));
const flags = (r) => r.map((s) => (s.skipped ? "bỏ" : s.total ? "giữ" : "chấm lại")).join(" ");

test("tua lùi: nốt sắp chơi lại được chấm lại, không bị bỏ", () => {
  assert.equal(flags(statsAfterSeek(played, notes, 5, 2)), "giữ giữ chấm lại chấm lại chấm lại chấm lại");
});
test("tua tới: chỉ nốt bị nhảy qua không tính điểm", () => {
  assert.equal(flags(statsAfterSeek(played, notes, 2, 4)), "giữ giữ bỏ bỏ chấm lại chấm lại");
});
test("tua tới rồi lùi về đầu: chấm lại toàn bộ", () => {
  assert.equal(flags(statsAfterSeek(statsAfterSeek(played, notes, 1, 5), notes, 5, 0)), Array(6).fill("chấm lại").join(" "));
});
