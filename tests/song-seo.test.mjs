import assert from "node:assert/strict";
import { test } from "node:test";
import { SONGS } from "@/content/songs";
import { composerNames, relatedSongs, songFacts, songListenTitle, songPageDescription } from "@/lib/song-seo";

test("chỉ khai nhạc sĩ khi có tên người thật", () => {
  for (const c of ["Dân ca Nam Bộ", "Thánh ca cổ điển", "Bài tập gam", "Traditional Bohemian", "Violit Studies", "J. Haydn (attr.)"]) {
    assert.deepEqual(composerNames(c), [], c);
  }
  assert.deepEqual(composerNames("L. v. Beethoven – Op. 27 No. 2"), ["L. v. Beethoven"]);
  assert.deepEqual(composerNames("Franz Wohlfahrt (1809–1883)"), ["Franz Wohlfahrt"]);
  assert.deepEqual(composerNames("G. H. Stölzel / J. S. Bach"), ["G. H. Stölzel", "J. S. Bach"]);
});

test("mô tả trang vừa khung tìm kiếm và không bị trùng giữa các bài", () => {
  for (const en of [false, true]) {
    const all = SONGS.map((s) => songPageDescription(s, en));
    for (const d of all) assert.ok(d.length <= 160, `${d.length}: ${d}`);
    assert.equal(new Set(all).size, all.length);
  }
});

test("tiêu đề nghe nhạc nêu tên bài", () => {
  assert.equal(songListenTitle("Amazing Grace", false), "Nghe Amazing Grace – Violin, Piano & Cello");
  assert.ok(songListenTitle("Lấp lánh ngôi sao nhỏ, khúc biến tấu số 12", false).startsWith("Nghe Lấp lánh"));
});

test("thông tin bài tính từ nốt thật", () => {
  const f = songFacts([{ n: "D4:2 A4:1", c: "D" }, { n: "R:1 B4:2", c: "G" }], 3, 60);
  assert.deepEqual(f, { low: "D4", high: "B4", strings: [1, 2], firstPosition: true, seconds: 6 });
  assert.equal(songFacts([{ n: "C6:3", c: "C" }], 3, 60).firstPosition, false);
  assert.equal(songFacts([{ n: "R:3", c: "C" }], 3, 60), null);
});

test("bài liên quan không lặp, không trỏ về chính nó, và bài nào cũng được trỏ tới", () => {
  const linked = new Set();
  for (const s of SONGS) {
    const r = relatedSongs(SONGS, s.id);
    assert.equal(r.length, 6, s.id);
    assert.equal(new Set(r.map((x) => x.id)).size, 6, s.id);
    assert.ok(!r.some((x) => x.id === s.id), s.id);
    r.forEach((x) => linked.add(x.id));
  }
  assert.deepEqual(SONGS.filter((s) => !linked.has(s.id)).map((s) => s.id), []);
  assert.deepEqual(relatedSongs(SONGS, "khong-co"), []);
});
