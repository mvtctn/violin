import test from "node:test";
import assert from "node:assert/strict";
import { analyzeSamples, fitTempo, followScore } from "../src/lib/audio/analyze-core.ts";

import { PLAYER, SCENES, SR as VSR, targetsFor, violin } from "./violin-synth.mjs";

const SR = 22050;
/** Bài thử: các nốt đen, nhịp 120, `n` nốt. */
const song = (n) => Array.from({ length: n }, (_, i) => ({ note: "A4", midi: 60 + [0, 2, 4, 5, 7, 9, 7, 4][i % 8], start: i * 0.5, dur: 0.5 }));
function play(targets, { stretch = 1, lead = 0, cents = 0, skip = () => false } = {}) {
  const last = targets[targets.length - 1];
  const out = new Float32Array(Math.ceil((lead + (last.start + last.dur) * stretch + 0.3) * SR));
  targets.forEach((t, i) => {
    if (skip(i)) return;
    const f = 440 * 2 ** ((t.midi + cents / 100 - 69) / 12);
    const from = Math.floor((lead + t.start * stretch) * SR);
    const len = Math.floor(t.dur * stretch * 0.92 * SR);
    for (let k = 0; k < len; k++) {
      const env = Math.min(1, k / 200, (len - k) / 200);
      for (const h of [1, 2, 3]) out[from + k] += ((0.25 / h) * env) * Math.sin((2 * Math.PI * f * h * k) / SR);
    }
  });
  return out;
}

test("so toàn bài, không dừng ở 16 ô nhịp đầu", async () => {
  const t = song(96);
  const r = await analyzeSamples(play(t), SR, t, 120);
  assert.equal(r.notes.length, 96);
  assert.ok(r.pitchScore >= 90 && r.rhythmScore >= 90, `${r.pitchScore}/${r.rhythmScore}`);
});

test("chơi chậm đều vẫn đúng nhịp và đo được tốc độ thật", async () => {
  const t = song(40);
  const r = await analyzeSamples(play(t, { stretch: 1.5, lead: 2 }), SR, t, 120);
  assert.ok(Math.abs(r.tempoBpm - 80) <= 2, `bpm ${r.tempoBpm}`);
  assert.ok(r.rhythmScore >= 90, `nhịp ${r.rhythmScore}`);
});

test("thu một phần bài chỉ chấm phần đã chơi", async () => {
  const t = song(64);
  const r = await analyzeSamples(play(t.slice(0, 20)), SR, t, 120);
  assert.equal(r.targetCount, 64);
  assert.ok(r.notes.length >= 20 && r.notes.length <= 21, `${r.notes.length}`);
  assert.ok(r.pitchScore >= 88, `${r.pitchScore}`);
});

test("nốt bỏ sót được báo đúng chỗ, nốt sau không bị lệch theo", async () => {
  const t = song(24);
  const r = await analyzeSamples(play(t, { skip: (i) => i === 9 }), SR, t, 120);
  assert.deepEqual(r.notes.filter((n) => n.detectedMidi === null).map((n) => n.index), [9]);
});

test("kéo cao hơn 35 cent bị trừ điểm cao độ", async () => {
  const t = song(16);
  const r = await analyzeSamples(play(t, { cents: 35 }), SR, t, 120);
  assert.ok(r.notes.every((n) => Math.abs(n.centsOff - 35) <= 8 && n.status === "warn"));
});

test("chơi sai quãng tám vẫn khớp nốt và báo lệch 1200 cent", async () => {
  const t = song(16);
  const r = await analyzeSamples(play(t, { cents: 1200 }), SR, t, 120);
  assert.equal(r.notes.length, 16);
  assert.ok(r.notes.every((n) => Math.abs(n.centsOff - 1200) <= 10));
});

test("nốt lặp kéo liền được ghép, không tính là bỏ sót và không chấm giờ vào", async () => {
  const t = [60, 60, 64, 67].map((midi, i) => ({ note: "A4", midi, start: i * 0.5, dur: 0.5 }));
  const r = await analyzeSamples(play([{ ...t[0], dur: 1.09 }, t[2], t[3]]), SR, t, 120);
  assert.deepEqual(r.notes.map((n) => [n.detectedMidi === null, n.held]), [[false, false], [false, true], [false, false], [false, false]]);
});

test("hai nốt cách nửa cung không bị gộp dù cùng lệch về phía nhau", () => {
  const midi = [...Array(20).fill(59.35), ...Array(20).fill(59.7)];
  assert.deepEqual(followScore(midi, [{ midi: 59 }, { midi: 60 }]), [{ from: 0, to: 20 }, { from: 20, to: 40 }]);
});

for (const [name, scene] of Object.entries(SCENES)) {
  test(`bản thu giả lập (${name}): đủ nốt, đúng cent, bắt được nốt bỏ`, async () => {
    const t = targetsFor();
    const r = await analyzeSamples(violin(t, { ...PLAYER, ...scene }), VSR, t, 120);
    const missed = r.notes.filter((n) => n.detectedMidi === null).map((n) => n.index);
    assert.deepEqual(missed, [13, 30]);
    const off = r.notes.filter((n) => n.detectedMidi !== null && Math.abs(n.centsOff - PLAYER.cents(null, n.index)) > 12);
    assert.ok(off.length <= 2, off.map((n) => `${n.index}: ${n.centsOff}`).join(", "));
  });
}

test("lên dây theo La 442 thì không bị báo cao 8 cent", async () => {
  const t = song(16);
  const r = await analyzeSamples(play(t, { cents: 1200 * Math.log2(442 / 440) }), SR, t, 120, 442);
  assert.ok(r.notes.every((n) => Math.abs(n.centsOff) <= 4));
});

test("im lặng không lỗi, nhịp không bị vài nốt sai kéo lệch", async () => {
  assert.equal((await analyzeSamples(new Float32Array(SR), SR, song(8), 120)).pitchScore, 0);
  const pts = Array.from({ length: 20 }, (_, i) => ({ x: i, y: 3 + 1.25 * i + (i === 7 ? 4 : 0) }));
  const { a, b } = fitTempo(pts);
  assert.ok(Math.abs(b - 1.25) < 0.01 && Math.abs(a - 3) < 0.05);
});
