import assert from "node:assert/strict";
import test from "node:test";
import { estimateTempo, listen, rawToMelody, transcribe, TranscribeError } from "../src/lib/arrange/transcribe.ts";
import { noteToMidi, parseSeq } from "../src/lib/music.ts";
import { EIGHTHS, ODE, PICKUP, PICKUP4, TWINKLE, WALTZ } from "./tunes.mjs";

/** Ngẫu nhiên có hạt giống để kết quả lặp lại được. */
function rng(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** Giả lập một người hát/kéo đàn: họa âm, rung, lệch chuẩn La, trễ nhịp, nhiễu phòng. */
function perform(spec, bpm, o = {}) {
  const { sr = 44100, cents = 0, vibrato = 0, jitter = 0, gap = 0.04, noise = 0.002, octave = 0, seed = 7, lead = 0.4, drift = 0 } = o;
  const rand = rng(seed);
  const evs = parseSeq(spec);
  const spb = 60 / bpm;
  const beats = evs.reduce((s, e) => s + e.beats, 0);
  const x = new Float32Array(Math.ceil((lead + beats * spb * (1 + Math.abs(drift)) + 0.6) * sr));
  let beat = 0;
  const at = (b) => lead + b * spb * (1 + (drift * b) / beats);
  for (const ev of evs) {
    if (ev.note) {
      const f = 440 * 2 ** ((noteToMidi(ev.note) + octave * 12 - 69 + cents / 100) / 12);
      const t0 = Math.max(0, at(beat) + (rand() - 0.5) * 2 * jitter);
      const t1 = at(beat + ev.beats) - gap;
      let ph = 0;
      for (let i = Math.floor(t0 * sr); i < t1 * sr && i < x.length; i++) {
        const t = i / sr - t0;
        const v = vibrato * Math.min(1, Math.max(0, (t - 0.15) / 0.2)) * Math.sin(2 * Math.PI * 5.6 * t);
        ph += (2 * Math.PI * f * 2 ** (v / 1200)) / sr;
        const env = Math.min(1, t / 0.03) * Math.min(1, (t1 - i / sr) / 0.04);
        x[i] += 0.22 * env * (Math.sin(ph) + 0.6 * Math.sin(2 * ph) + 0.35 * Math.sin(3 * ph) + 0.15 * Math.sin(4 * ph));
      }
    }
    beat += ev.beats;
  }
  for (let i = 0; i < x.length; i++) x[i] += (rand() - 0.5) * 2 * noise;
  return { x, sr };
}

/** Tỉ lệ nốt đúng cả cao độ (tính tới dời quãng 8 toàn bài) lẫn vị trí so với đáp án. */
function accuracy(notes, spec, scale = 1) {
  const truth = [];
  let b = 0;
  for (const e of parseSeq(spec)) {
    if (e.note) truth.push({ s: b, m: noteToMidi(e.note) });
    b += e.beats;
  }
  const off = notes[0].s;
  let hit = 0;
  for (const t of truth) if (notes.some((n) => Math.abs((n.s - off) * scale - t.s) < 0.13 && (n.m - t.m) % 12 === 0)) hit++;
  return hit / Math.max(truth.length, notes.length);
}

/** Bè đệm: hợp âm rải nhỏ hơn giai điệu, có âm đầu gảy rồi tắt dần như piano. */
function backing({ x, sr }, bpm, chords, level) {
  const step = 30 / bpm;
  for (let k = 0; 0.4 + k * step < x.length / sr - 0.6; k++) {
    const chord = chords[Math.floor(k / 8) % chords.length];
    const f = 440 * 2 ** ((chord[k % chord.length] - 69) / 12);
    const from = Math.floor((0.4 + k * step) * sr);
    for (let i = 0; i < step * 1.6 * sr && from + i < x.length; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.005) * Math.exp(-t * 3);
      for (let h = 1; h <= 4; h++) x[from + i] += (level * env * Math.sin(2 * Math.PI * f * h * t)) / h;
    }
  }
  return { x, sr };
}

test("có nhạc đệm nhỏ: vẫn chép được giai điệu và báo là có đệm", async (t) => {
  const { x, sr } = backing(perform(ODE, 100, { vibrato: 20, jitter: 0.015 }), 100, [[50, 57, 62, 66], [45, 52, 57, 61]], 0.07);
  const heard = await listen(x, sr);
  const r = rawToMelody(heard.raw);
  const acc = accuracy(r.notes, ODE);
  t.diagnostic(`đúng ${Math.round(acc * 100)}%`);
  assert.equal(heard.mixed, true);
  assert.ok(acc >= 0.85, `chỉ đúng ${acc}`);
});

test("một mình, phòng ồn: không nhận nhầm là có nhạc đệm", async () => {
  const { x, sr } = perform(TWINKLE, 96, { noise: 0.03, vibrato: 25 });
  assert.equal((await listen(x, sr)).mixed, false);
});

const cases = [
  ["Ode to Joy, chuẩn", ODE, 100, 4, {}],
  ["Ode to Joy, giọng nam trầm lệch 35 cent", ODE, 92, 4, { octave: -2, cents: -35, vibrato: 25, jitter: 0.025 }],
  ["Twinkle, violin rung", TWINKLE, 84, 4, { vibrato: 35, jitter: 0.03, cents: 12 }],
  ["Waltz 3/4", WALTZ, 120, 3, { vibrato: 20, jitter: 0.02 }],
  ["Móc đơn", EIGHTHS, 88, 4, { jitter: 0.02, vibrato: 15 }],
  ["Nhịp trôi dần 8%", ODE, 96, 4, { drift: 0.08, jitter: 0.015 }],
  ["lấy đà 1 phách, 3/4", PICKUP, 108, 3, { jitter: 0.02, vibrato: 15, hint: { beatsPerBar: 3 } }, 2],
  ["lấy đà 1 phách, 4/4", PICKUP4, 100, 4, { jitter: 0.02 }, 3],
  ["48 kHz, phòng ồn", TWINKLE, 96, 4, { sr: 48000, noise: 0.02, vibrato: 20 }],
];
for (const [name, spec, bpm, meter, o, first = 0] of cases) {
  test(`nhận giai điệu: ${name}`, async (t) => {
    const { x, sr } = perform(spec, bpm, o);
    const r = await transcribe(x, sr, o.hint);
    const acc = accuracy(r.notes, spec);
    t.diagnostic(`đúng ${(acc * 100).toFixed(0)}% · ${r.bpm} bpm (thật ${bpm}) · ${r.beatsPerBar}/4 · khớp nhịp ${r.rhythmConfidence.toFixed(2)}`);
    assert.ok(acc >= 0.9, `chỉ đúng ${(acc * 100).toFixed(0)}%: ${JSON.stringify(r.notes)}`);
    assert.ok(Math.abs(r.bpm - bpm * (o.drift ? 1 - o.drift / 2 : 1)) <= 5, `bpm ${r.bpm}`);
    assert.equal(r.beatsPerBar, meter);
    assert.equal(((r.notes[0].s % meter) + meter) % meter, first, "vạch nhịp lệch");
  });
}

for (const [bpm, late] of [[72, 0.09], [80, 0.26], [120, 0.2], [100, -0.03]]) {
  test(`thu cùng máy đếm nhịp ${bpm} bpm, vào trễ ${late * 1000} ms: bám đúng phách`, async () => {
    const { x, sr } = perform(EIGHTHS, bpm, { lead: 1 + late, jitter: 0.02 });
    const r = await transcribe(x, sr, { bpm, beatsPerBar: 4, clickOrigin: 1 });
    assert.equal(r.notes[0].s, 0);
    assert.ok(accuracy(r.notes, EIGHTHS) >= 0.9);
  });
}

test("im lặng, quá ngắn, chỉ có nhiễu → báo lỗi rõ ràng", async () => {
  await assert.rejects(transcribe(new Float32Array(44100 * 3), 44100), (e) => e instanceof TranscribeError && e.code === "silent");
  await assert.rejects(transcribe(new Float32Array(2000), 44100), (e) => e.code === "too_short");
  const r = rng(3);
  const n = Float32Array.from({ length: 44100 * 4 }, () => (r() - 0.5) * 0.3);
  await assert.rejects(transcribe(n, 44100), (e) => e.code === "no_melody");
});

test("dò nhịp từ thời điểm vào nốt", () => {
  assert.ok(estimateTempo([0, 0.5, 1, 1.5, 2, 3, 3.5, 4]).fit > 0.9);
});
