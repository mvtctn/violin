import assert from "node:assert/strict";
import { test } from "node:test";
import { SONGS } from "../src/content/songs.ts";
import { buildTimeline, songNeeds } from "../src/lib/audio/engine.ts";
import { CURVE_RATE, cleanStyle, curves, DEFAULT_STYLE, express, TECHNIQUES } from "../src/lib/audio/expression.ts";

const play = (song, style) => {
  const tl = buildTimeline(song, song.bpm, 0);
  express(tl, song, { ...DEFAULT_STYLE, ...style });
  return tl;
};
const song = { id: "x", bpm: 60, beatsPerBar: 4, piano: "block", cello: "root", measures: [{ n: "A4:1 B4:0.25 C5:0.25 A4:0.5 E5:2", c: "C" }, { n: "G3:4", c: "C" }] };

test("mặc định: kéo vĩ, rung vừa ở nốt dài; nốt ngắn và dây Sol buông không rung", () => {
  const { violin } = play(song, {});
  assert.ok(violin.every((n) => n.x.art === "arco"));
  assert.deepEqual(violin.map((n) => !!n.x.vib), [true, false, false, true, true, false]);
  assert.ok(violin.every((n) => (n.x.vib ?? 0) <= 18));
  assert.ok(play(song, { vibrato: 0 }).violin.every((n) => !n.x.vib));
});

test("đường rung: vào thẳng, rung đúng tốc độ và độ sâu, không lệch cao độ", () => {
  const { rate, gain } = curves({ art: "arco", vib: 18, rate: 5.7 }, 2, 1.2, 1, false, () => 0.5);
  const cents = [...rate].map((v) => 1200 * Math.log2(v));
  assert.equal(gain.length, rate.length);
  assert.ok(cents.slice(0, 0.17 * CURVE_RATE).every((c) => Math.abs(c) < 0.01));
  const mid = cents.slice(0.6 * CURVE_RATE, 2 * CURVE_RATE);
  assert.ok(Math.max(...mid) > 12 && Math.max(...mid) <= 18 && Math.min(...mid) >= -21);
  assert.ok(Math.abs(mid.reduce((a, b) => a + b, 0) / mid.length) < 4);
  let turns = 0;
  for (let i = 1; i < mid.length; i++) if (mid[i - 1] < 0 && mid[i] >= 0) turns++;
  assert.ok(turns / 1.4 > 4.5 && turns / 1.4 < 7);
  assert.equal(curves({ art: "arco" }, 1, 1, 1), null);
});

test("vuốt đi từ nốt cũ và tới đúng nốt mới", () => {
  const { rate } = curves({ art: "arco", glide: -3 }, 1, 0.5, 1);
  assert.ok(Math.abs(1200 * Math.log2(rate[0]) + 300) < 0.1);
  assert.ok(Math.abs(rate[0.11 * CURVE_RATE] - 1) < 1e-6);
});

test("mỗi bè chọn kỹ thuật riêng; bộ bản thu chỉ tải khi có nốt dùng tới", () => {
  const tl = play(song, { cello: "pizz", viola: "trem" });
  assert.ok(tl.cello.every((n) => n.x.art === "pizz") && tl.viola.every((n) => n.x.art === "trem") && tl.violin.every((n) => n.x.art === "arco"));
  assert.ok(Object.keys(songNeeds(song)).every((k) => !k.includes("-")));
});

test("theo bài: valse gảy bè trầm, Mùa đông gảy đệm, mọi bài đều có cách chơi hợp lệ", () => {
  const auto = { violin: "auto", viola: "auto", cello: "auto" };
  for (const s of SONGS) {
    const tl = play(s, auto);
    for (const part of ["violin", "viola", "cello"]) for (const n of tl[part]) assert.ok(n.tied || ["arco", "pizz", "spic", "trem"].includes(n.x.art), s.id);
  }
  const by = (id) => play(SONGS.find((s) => s.id === id), auto);
  assert.ok(by("chopin-waltz-am").cello.some((n) => n.x.art === "pizz"));
  assert.ok(by("vivaldi-winter").viola.every((n) => n.x.art === "pizz"));
  assert.ok(by("vivaldi-winter").violin.some((n) => n.x.vib));
});

test("bản lưu hỏng hoặc lạ thì về mặc định", () => {
  assert.deepEqual(cleanStyle(null), DEFAULT_STYLE);
  assert.deepEqual(cleanStyle({ vibrato: 9, violin: "??", mute: 1 }), DEFAULT_STYLE);
  for (const x of TECHNIQUES) assert.equal(cleanStyle({ viola: x }).viola, x);
});
