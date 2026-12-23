import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SONGS } from "@/content/songs";
import { noteToMidi, chordMidis, fingeringFor, parseSeq } from "@/lib/music";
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

/** Các bài chỉ có trong cơ sở dữ liệu: đọc thẳng từ migration để kiểm. */
const songsInMigrations = (...files) =>
  files.flatMap((f) =>
    readFileSync(new URL(`../database/migrations/${f}`, import.meta.url), "utf8")
      .split("\n")
      .filter((l) => l.startsWith("INSERT INTO songs"))
      .map((l) => {
        assert.match(l, /ON CONFLICT \(id\) DO NOTHING;\s*$/);
        const v = [...l.slice(l.indexOf("VALUES (")).matchAll(/'((?:[^']|'')*)'|(?<=, )(\d+)(?=[,)])/g)].map((m) => m[1]?.replaceAll("''", "'") ?? Number(m[2]));
        const [id, title, titleEn, composer, , difficulty, bpm, beatsPerBar, piano, cello, description, descriptionEn, measures, sort] = v;
        return { id, title, titleEn, composer, difficulty, bpm, beatsPerBar, piano, cello, description, descriptionEn, measures: JSON.parse(measures), sort };
      }),
  );
const addedSongs = songsInMigrations("0026_songs_100_more_a.sql", "0027_songs_100_more_b.sql");
const advancedSongs = songsInMigrations("0028_songs_100_advanced_a.sql", "0029_songs_100_advanced_b.sql", "0030_songs_100_advanced_c.sql");

/** 300 bài có trước, đúng như trong cơ sở dữ liệu: bản gốc rồi áp các bản chép lại ở 0025. */
const earlierSongs = (() => {
  const read = (f) => readFileSync(new URL(`../database/migrations/${f}`, import.meta.url), "utf8").split("\n");
  const songs = new Map();
  for (const l of read("0019_v313_songs_200_seed.sql")) {
    const m = /VALUES \('([^']+)', '((?:[^']|'')*)'.*'(\[\{.*\}\])'/.exec(l);
    if (m) songs.set(m[1], { id: m[1], title: m[2].replaceAll("''", "'"), measures: JSON.parse(m[3].replaceAll("''", "'")) });
  }
  for (const l of read("0025_songs_from_sources.sql")) {
    const m = /measures = '(\[\{.*\}\])'.*WHERE id = '([^']+)'/.exec(l);
    if (m) songs.get(m[2]).measures = JSON.parse(m[1].replaceAll("''", "'"));
  }
  return [...songs.values(), ...addedSongs];
})();

/** Kiểm từng ô nhịp: đủ phách, trong tầm cữ, dấu nối đúng cao độ, hợp âm đọc được. */
function checkMeasures(s, highest) {
  assert.ok(Number.isInteger(s.bpm) && s.bpm >= 30 && s.bpm <= 240 && s.beatsPerBar >= 2 && s.beatsPerBar <= 12, s.id);
  let tied = null;
  s.measures.forEach((m, i) => {
    const at = `${s.id} ô ${i + 1}`;
    const seq = parseSeq(m.n);
    assert.ok(Math.abs(seq.reduce((a, e) => a + e.beats, 0) - s.beatsPerBar) < 0.002, at);
    for (const e of seq) {
      if (tied) assert.equal(e.note && noteToMidi(e.note), tied, `${at}: dấu nối khác cao độ`);
      if (e.note) assert.ok(noteToMidi(e.note) >= 55 && noteToMidi(e.note) <= highest, `${at}: ${e.note}`);
      tied = e.tie ? noteToMidi(e.note) : null;
    }
    for (const c of m.c.split(" ").filter(Boolean)) assert.ok(chordMidis(c).length, `${at}: ${c}`);
  });
  assert.equal(tied, null, `${s.id}: nốt cuối còn dấu nối`);
}

test("100 bài thêm mới: đủ số lượng, không trùng mã và tên với kho cũ", () => {
  assert.equal(addedSongs.length, 100);
  assert.equal(new Set(addedSongs.map((s) => s.id)).size, 100);
  assert.deepEqual(addedSongs.map((s) => s.sort).sort((a, b) => a - b), Array.from({ length: 100 }, (_, i) => 202 + i));
  const seed = readFileSync(new URL("../database/migrations/0019_v313_songs_200_seed.sql", import.meta.url), "utf8");
  const old = [...seed.matchAll(/VALUES \('([^']+)', '((?:[^']|'')*)'/g)];
  assert.equal(old.length, 200);
  for (const s of addedSongs) assert.ok(!old.some((o) => o[1] === s.id || o[2].replaceAll("''", "'") === s.title), s.id);
});

test("100 bài thêm mới: đúng số phách, đúng tầm cữ, hợp âm và dấu nối đọc được", () => {
  for (const s of addedSongs) checkMeasures(s, 96);
});

test("100 bài nâng cao: đủ số lượng, không trùng mã và tên, đủ hai ngôn ngữ", () => {
  assert.equal(advancedSongs.length, 100);
  assert.deepEqual(advancedSongs.map((s) => s.sort), Array.from({ length: 100 }, (_, i) => 302 + i));
  for (const k of ["id", "title", "titleEn", "description", "descriptionEn"]) assert.equal(new Set(advancedSongs.map((s) => s[k])).size, 100, k);
  assert.equal(earlierSongs.length, 300);
  const ids = new Set(earlierSongs.map((s) => s.id));
  const titles = new Set(earlierSongs.map((s) => s.title));
  for (const s of advancedSongs) {
    assert.equal(s.difficulty, "Nâng cao", s.id);
    assert.ok(s.composer && !ids.has(s.id) && !titles.has(s.title), s.id);
  }
});

test("100 bài nâng cao: nốt chơi được trên violin, mọi ô có hợp âm, một lượt từ 3 phút", () => {
  for (const s of advancedSongs) {
    checkMeasures(s, 100);
    s.measures.forEach((m, i) => assert.ok(m.c.trim(), `${s.id} ô ${i + 1}: thiếu hợp âm`));
    const seconds = (s.measures.length * s.beatsPerBar * 60) / s.bpm;
    assert.ok(seconds >= 180, `${s.id}: ${seconds} giây`);
    assert.equal(withExcerptFlag(s).excerpt, false, s.id);
  }
});

/** Chuỗi 9 quãng liên tiếp: đổi giọng hay đổi tên bài vẫn nhận ra cùng một giai điệu. */
function melodyPrints(measures) {
  const notes = [];
  let tied = false;
  for (const e of measures.flatMap((m) => parseSeq(m.n))) {
    if (e.note && !tied) notes.push(noteToMidi(e.note));
    tied = Boolean(e.note && e.tie);
  }
  const steps = notes.slice(1).map((n, i) => n - notes[i]);
  const prints = new Set();
  for (let i = 0; i + 9 <= steps.length; i++) {
    const w = steps.slice(i, i + 9);
    if (new Set(w).size > 2) prints.add(w.join(","));
  }
  return prints;
}
function sameMelody(a, b) {
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  let hits = 0;
  for (const p of small) if (big.has(p)) hits++;
  return small.size > 0 && hits / small.size >= 0.5;
}

test("100 bài nâng cao: không trùng giai điệu với kho cũ và với nhau", () => {
  const up = { "F#5": "G#5", E5: "F#5", D5: "E5", "C#5": "D#5", B4: "C#5", A4: "B4" };
  const canon = SONGS.find((s) => s.id === "canon");
  const moved = canon.measures.slice(0, 40).map((m) => ({ ...m, n: m.n.replace(/[A-G]#?\d/g, (n) => up[n] ?? n) }));
  assert.ok(sameMelody(melodyPrints(canon.measures.slice(0, 40)), melodyPrints(canon.measures)), "bộ dò phải nhận ra bài trùng");
  assert.ok(sameMelody(melodyPrints(moved.slice(0, 4).concat(moved.slice(0, 4))), melodyPrints(canon.measures.slice(0, 4).concat(canon.measures.slice(0, 4)))), "bộ dò phải nhận ra bài đổi giọng");
  const all = [...earlierSongs, ...advancedSongs].map((s) => ({ id: s.id, prints: melodyPrints(s.measures) }));
  for (let i = 300; i < all.length; i++)
    for (let j = 0; j < i; j++) assert.ok(!sameMelody(all[i].prints, all[j].prints), `${all[i].id} trùng ${all[j].id}`);
});

test("bài mới ghi đúng là trọn vẹn hay trích đoạn", () => {
  const flag = (id) => withExcerptFlag(addedSongs.find((s) => s.id === id)).excerpt;
  for (const id of ["bach-e-major-concerto", "bach-gavotte-rondeau", "beethoven-rondo", "hallelujah", "entertainer"]) assert.equal(flag(id), true, id);
  for (const id of ["bach-cello-prelude", "bach-presto-gm", "happy-farmer", "arirang"]) assert.equal(flag(id), false, id);
});

test("100 bài nâng cao: nốt nào cũng có thế bấm, kể cả trên Mi6", () => {
  for (const s of advancedSongs)
    for (const e of s.measures.flatMap((m) => parseSeq(m.n))) if (e.note) assert.ok(fingeringFor(e.note), `${s.id}: ${e.note}`);
  assert.deepEqual(["E6", "F6", "A6", "B6", "E7"].map((n) => [fingeringFor(n).position, fingeringFor(n).finger]), [[3, 4], [7, 2], [7, 4], [11, 1], [11, 4]]);
  assert.equal(fingeringFor("F7"), null);
});
