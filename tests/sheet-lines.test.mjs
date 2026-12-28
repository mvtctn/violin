import assert from "node:assert/strict";
import test from "node:test";
import { SONGS } from "../src/content/songs.ts";
import { parseSeq } from "../src/lib/music.ts";
import { evWidth, lineAt, sheetLines, STAFF_PAD } from "../src/lib/sheet-lines.ts";

const evs = (song) => song.measures.flatMap((m) => parseSeq(m.n));
const sum = (list) => list.reduce((s, ev) => s + ev.beats, 0);

test("ngắt dòng không mất nốt, chỉ ngắt ở vạch nhịp và vừa bề rộng", () => {
  for (const song of SONGS) {
    const events = evs(song);
    for (const width of [560, 900, 1400]) {
      const lines = sheetLines(events, song.beatsPerBar, width);
      assert.deepEqual(lines.flatMap((l) => l.events), events, song.id);
      assert.deepEqual(lines.map((l) => l.last), lines.map((_, i) => i === lines.length - 1));
      let beat = 0, note = 0, bar = 0;
      for (const l of lines) {
        assert.ok(Math.abs(l.beat - beat) < 0.01 && l.note === note && l.bar === bar, `${song.id}: đầu dòng ở ô ${bar}`);
        const w = l.events.reduce((s, ev) => s + evWidth(ev), STAFF_PAD.left + STAFF_PAD.right);
        assert.ok(l.bars === 1 || w <= width + 0.01, `${song.id}: dòng rộng ${w}`);
        beat += sum(l.events);
        note += l.notes;
        bar += l.bars;
      }
    }
  }
});

test("tìm đúng dòng theo phách", () => {
  const lines = sheetLines(parseSeq(Array(40).fill("A4:1").join(" ")), 4, 560);
  assert.ok(lines.length > 2);
  assert.equal(lineAt(lines, -4), 0);
  lines.forEach((l, i) => {
    assert.equal(lineAt(lines, l.beat), i);
    assert.equal(lineAt(lines, l.beat + 0.5), i);
  });
  assert.equal(lineAt(lines, 999), lines.length - 1);
});
