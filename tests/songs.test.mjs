import assert from "node:assert/strict";
import { test } from "node:test";
import { SONGS } from "@/content/songs";
import { noteToMidi, chordMidis, parseSeq } from "@/lib/music";
import { barsLabel, isExcerpt, withExcerptFlag } from "@/lib/song-length";
import { songPageTitle } from "@/lib/song-seo";

const song = (composer, bars, bpm = 72) => ({
  id: "x", title: "X", composer, difficulty: "Cơ bản", bpm, beatsPerBar: 4, piano: "block", cello: "root", description: "",
  measures: Array.from({ length: bars }, (_, i) => ({ n: `D4:${i}`, c: "D" })),
});

test("đoạn ngắn không bị lặp lại cho dài thêm", () => {
  const s = withExcerptFlag(song("Bài tập Violit", 8));
  assert.equal(s.measures.length, 8);
  assert.equal(s.excerpt, false);
  assert.equal(barsLabel(s, false), "8 ô nhịp");
});

test("mọi bài trong kho đúng số phách, đúng tầm cữ violin và hợp âm đọc được", () => {
  for (const s of SONGS) {
    s.measures.forEach((m, i) => {
      const at = `${s.id} ô ${i + 1}`;
      const beats = parseSeq(m.n).reduce((a, e) => a + e.beats, 0);
      assert.ok(Math.abs(beats - s.beatsPerBar) < 0.002, `${at}: ${beats} phách`);
      for (const e of parseSeq(m.n)) if (e.note) assert.ok(noteToMidi(e.note) >= 55 && noteToMidi(e.note) <= 100, `${at}: ${e.note}`);
      for (const c of m.c.split(" ").filter(Boolean)) assert.ok(chordMidis(c).length, `${at}: ${c}`);
    });
  }
});

test("Canon cung Rê mở đầu bằng giai điệu của violin, không phải bè đệm", () => {
  const canon = SONGS.find((s) => s.id === "canon");
  assert.deepEqual(canon.measures.slice(0, 4).map((m) => m.n), ["F#5:2 E5:2", "D5:2 C#5:2", "B4:2 A4:2", "B4:2 C#5:2"]);
});

test("bài đủ dài thì giữ nguyên", () => {
  const s = withExcerptFlag(song("J. S. Bach", 60));
  assert.equal(s.measures.length, 60);
  assert.equal(s.excerpt, false);
  assert.equal(barsLabel(s, true), "60 bars");
});

test("chỉ tác phẩm của nhạc sĩ mới là trích đoạn", () => {
  assert.equal(isExcerpt("F. Mendelssohn", 7), true);
  assert.equal(isExcerpt("A. Vivaldi – Op. 8 No. 1", 14), true);
  for (const c of ["Dân ca Nam Bộ", "Bài tập gam", "P. & M. Hill (1893)", "J.A.P. Schulz", "J. A. P. Schulz", "Thánh ca cổ điển"]) assert.equal(isExcerpt(c, 8), false, c);
});

test("tiêu đề trang bản nhạc vừa khung tìm kiếm", () => {
  assert.equal(songPageTitle("Trống cơm", "Trong Com", false), "Trống cơm (Trong Com) – Sheet Violin & Nghe Mẫu");
  assert.equal(songPageTitle("Hot Cross Buns", "Hot Cross Buns", true), "Hot Cross Buns – Violin Sheet Music & Audio");
  const t = songPageTitle("Lấp lánh ngôi sao nhỏ", "Twinkle, Twinkle, Little Star", false);
  assert.ok(`${t} · Violit`.length <= 60, t);
  assert.ok(t.startsWith("Lấp lánh ngôi sao nhỏ"));
});
