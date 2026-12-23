import assert from "node:assert/strict";
import { test } from "node:test";
import { attackCut, FADE, trimmed } from "@/lib/audio/attack";

const RATE = 44100;
/** Âm La kéo dài 2 giây, to dần đều trong `rise` giây sau `silence` giây lặng. */
const tone = (rise, silence = 0) =>
  Float32Array.from({ length: RATE * 2 }, (_, i) => {
    const t = i / RATE - silence;
    return t < 0 ? 0 : Math.min(1, rise ? t / rise : 1) * Math.sin(2 * Math.PI * 440 * t);
  });
/** Lúc tiếng to bằng nửa mức lớn nhất. */
const heardAt = (d) => {
  const w = 220;
  const rms = [];
  for (let i = 0; i + w < RATE * 0.6; i += w) rms.push(Math.hypot(...d.subarray(i, i + w)));
  return (rms.findIndex((v) => v >= Math.max(...rms) * 0.5) * w) / RATE;
};

test("mẫu vào tiếng chậm được cắt để nghe rõ ngay khi phát", () => {
  for (const rise of [0.15, 0.3, 0.5]) {
    const raw = tone(rise);
    assert.ok(heardAt(raw) > 0.06, `${rise}: mẫu thử phải chậm`);
    const cut = attackCut(raw, RATE);
    assert.ok(heardAt(trimmed(raw, RATE, cut)) <= FADE + 0.005, `${rise}: ${heardAt(trimmed(raw, RATE, cut))}`);
  }
});

test("mẫu vào tiếng nhanh giữ nguyên, chỉ bỏ khoảng lặng ở đầu", () => {
  assert.equal(attackCut(tone(0), RATE), 0);
  assert.deepEqual(trimmed(tone(0), RATE, 0), tone(0));
  const cut = attackCut(tone(0, 0.05), RATE);
  assert.ok(Math.abs(cut - 0.05) <= 0.006, String(cut));
});

test("cắt xong bắt đầu từ 0 nên không có tiếng tách; mẫu rỗng không lỗi", () => {
  const raw = tone(0.3);
  const out = trimmed(raw, RATE, attackCut(raw, RATE));
  assert.equal(out[0], 0);
  assert.ok(out.length < raw.length);
  assert.equal(attackCut(new Float32Array(1000), RATE), 0);
});

test("cú nảy ngắn giữa chừng không đánh lừa phép cắt", () => {
  const raw = tone(0.3).map((v, i) => v + (i > RATE * 0.05 && i < RATE * 0.065 ? 0.6 * Math.sin((2 * Math.PI * 440 * i) / RATE) : 0));
  const out = trimmed(raw, RATE, attackCut(raw, RATE));
  assert.ok(heardAt(out) <= FADE + 0.006, String(heardAt(out)));
});
