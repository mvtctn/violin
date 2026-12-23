import test from "node:test";
import assert from "node:assert/strict";
import { SONGS } from "../src/content/songs.ts";
import { songToMusicXML } from "../src/lib/musicxml.ts";

test("mọi bài trong kho xuất MusicXML 4 bè, ô nhịp nào cũng đủ phách", () => {
  for (const s of SONGS) {
    const xml = songToMusicXML(s);
    assert.equal(xml.match(/<score-part id/g).length, 4, s.id);
    const divisions = Number(/<divisions>(\d+)/.exec(xml)[1]);
    assert.doesNotMatch(xml, /undefined|NaN/, s.id);
    for (const part of xml.split('<part id="').slice(1)) {
      const bars = part.split("<measure ").slice(1);
      assert.equal(bars.length, s.measures.length, s.id);
      bars.forEach((bar, i) => {
        const voices = {};
        for (const n of bar.split("<note>").slice(1)) {
          if (n.startsWith("<chord/>")) continue;
          const v = /<voice>(\d)/.exec(n)[1];
          voices[v] = (voices[v] ?? 0) + Number(/<duration>([\d.]+)/.exec(n)[1]);
        }
        for (const v in voices) assert.equal(voices[v], s.beatsPerBar * divisions, `${s.id} bè ${part.slice(0, 2)} ô ${i + 1} giọng ${v}`);
      });
    }
  }
});

test("hóa biểu theo giọng thật của bài, không mặc định Đô trưởng", () => {
  const keys = new Set(SONGS.map((s) => /<fifths>(-?\d+)/.exec(songToMusicXML(s))[1]));
  assert.ok(keys.size >= 4, [...keys].join());
});
