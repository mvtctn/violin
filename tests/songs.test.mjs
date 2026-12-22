import assert from "node:assert/strict";
import { test } from "node:test";
import { barsLabel, isExcerpt, withPracticeLength } from "@/lib/song-length";
import { songPageTitle } from "@/lib/song-seo";

const song = (composer, bars, bpm = 72) => ({
  id: "x", title: "X", composer, difficulty: "Cơ bản", bpm, beatsPerBar: 4, piano: "block", cello: "root", description: "",
  measures: Array.from({ length: bars }, (_, i) => ({ n: `D4:${i}`, c: "D" })),
});

test("lặp đoạn ngắn nhưng vẫn giữ số ô nhịp thật", () => {
  const s = withPracticeLength(song("Bài tập Violit", 8));
  assert.equal(s.sourceBars, 8);
  assert.equal(s.measures.length, 43);
  assert.deepEqual(s.measures.at(-1), { n: "D4:7", c: "D" });
  assert.equal(barsLabel(s, false), "8 ô nhịp, lặp lại để luyện");
});

test("bài đủ dài thì giữ nguyên", () => {
  const s = withPracticeLength(song("J. S. Bach", 60));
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
