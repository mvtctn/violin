import assert from "node:assert/strict";
import { test } from "node:test";
import { centsFromA, nearestOpenString, summarize } from "@/lib/open-string";
import { parseTrial } from "@/lib/trial";

test("đo độ lệch so với nốt La", () => {
  assert.equal(centsFromA(440), 0);
  assert.ok(Math.abs(centsFromA(430) + 39.8) < 0.1);
  assert.ok(Math.abs(centsFromA(220, true)) < 1e-9, "giọng thấp hơn một quãng tám vẫn là nốt La");
  assert.ok(Math.abs(centsFromA(215, true) - centsFromA(430)) < 1e-9);
  assert.equal(centsFromA(220), -1200);
});

test("nhận ra dây khác", () => {
  for (const [hz, s] of [[196, "G3"], [293.66, "D4"], [450, "A4"], [659.26, "E5"]]) assert.equal(nearestOpenString(centsFromA(hz)), s);
});

test("kết quả không bị vài mẫu nhiễu kéo lệch", () => {
  assert.equal(summarize([]), null);
  const r = summarize([...Array(26).fill(-20), 250, 280, -290, 100]);
  assert.deepEqual(r, { cents: -20, inTune: false, steady: true });
  assert.equal(summarize([3, 4, 5]).inTune, true);
  assert.equal(summarize([-60, -30, 0, 30, 60]).steady, false);
});

test("chỉ nhận kết quả học thử hợp lệ và còn mới", () => {
  const now = 1_800_000_000_000;
  const ok = { lessonId: "l1-parts", answers: [1, 2, 0], at: now - 1000 };
  assert.deepEqual(parseTrial(JSON.stringify(ok), now), ok);
  for (const bad of [null, "", "{", "null", "[]", JSON.stringify({ ...ok, answers: ["x"] }), JSON.stringify({ ...ok, answers: [99] }), JSON.stringify({ ...ok, at: now - 15 * 86_400_000 }), JSON.stringify({ ...ok, lessonId: 1 })]) {
    assert.equal(parseTrial(bad, now), null);
  }
});
