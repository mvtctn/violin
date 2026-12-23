import assert from "node:assert/strict";
import test from "node:test";
import { arrange, melodyBars, newDoc, scaleTempo, shiftBars, transposeDoc } from "../src/lib/arrange/arranger.ts";
import { detectKey, harmonize, keyLabel } from "../src/lib/arrange/harmony.ts";
import { arrangementToMidi, arrangementToMusicXML } from "../src/lib/arrange/export.ts";
import { noteToMidi, parseSeq } from "../src/lib/music.ts";
import { EIGHTHS, ODE, TWINKLE, WALTZ } from "./tunes.mjs";

const melody = (spec) => {
  let s = 0;
  const out = [];
  for (const e of parseSeq(spec)) {
    if (e.note) out.push({ s, d: e.beats, m: noteToMidi(e.note) });
    s += e.beats;
  }
  return out;
};

test("dò tông", () => {
  assert.equal(keyLabel(detectKey(melody(ODE))), "D");
  assert.equal(keyLabel(detectKey(melody(TWINKLE))), "A");
  assert.equal(keyLabel(detectKey(melody(WALTZ))), "G");
  assert.equal(keyLabel(detectKey(melody("A4:1 C5:1 E5:1 A5:1 G#5:1 E5:1 B4:1 G#4:1 A4:1 C5:1 D5:1 F5:1 E5:1 D5:0.5 B4:0.5 A4:2"))), "Am");
});

test("hợp âm: mở và kết ở chủ, nốt mạnh thuộc hợp âm", () => {
  const c = harmonize(melody(ODE), 8, 4, { tonic: 2, mode: "major" });
  assert.equal(c.length, 8);
  assert.ok(c[0].startsWith("D"));
  assert.ok(c[7].split(" ").at(-1) === "D", c.join(" | "));
  assert.ok(new Set(c.join(" ").split(" ")).size >= 2, "hòa âm quá nghèo");
});

for (const [B, spec] of [[4, ODE], [3, WALTZ], [2, "G4:1 A4:1 B4:0.5 A4:0.5 G4:1 D5:1.5 B4:0.5 G4:2"]]) {
  for (const style of ["ballad", "waltz", "classical", "baroque", "folk"]) {
    test(`phối bè ${style} ${B}/4: đủ bè, đúng tầm, khớp ô nhịp`, () => {
      const doc = { ...newDoc(melody(spec), 96, B), style };
      const { song, introBars } = arrange(doc, { title: "t", composer: "c" });
      const total = song.measures.length * B;
      assert.equal(song.measures.length, introBars + 2 * melodyBars(doc.notes, B));
      song.measures.forEach((m, i) => {
        const evs = parseSeq(m.n);
        assert.ok(Math.abs(evs.reduce((s, e) => s + e.beats, 0) - B) < 1e-9, `ô ${i + 1}: ${m.n}`);
        for (const e of evs) if (e.note) assert.ok(noteToMidi(e.note) >= 55 && noteToMidi(e.note) <= 88);
      });
      const range = { viola: [48, 76], cello: [36, 60], piano: [36, 84] };
      for (const [part, [lo, hi]] of Object.entries(range)) {
        const p = song.parts[part];
        assert.ok(p.length >= song.measures.length, `${part} thiếu nốt`);
        for (const n of p) {
          assert.ok(Number.isInteger(n.m) && n.m >= lo && n.m <= hi, `${part} ${n.m}`);
          assert.ok(n.d > 0 && n.s >= 0 && n.s + n.d <= total + 1e-9);
        }
        for (let b = 0; b < song.measures.length; b++) assert.ok(p.some((n) => n.s < (b + 1) * B && n.s + n.d > b * B), `${part} im ở ô ${b + 1}`);
      }
      for (const p of ["viola", "cello"]) {
        const s = [...song.parts[p]].sort((a, b) => a.s - b.s);
        for (let i = 1; i < s.length; i++) assert.ok(s[i].s >= s[i - 1].s + s[i - 1].d - 1e-9, `${p} chồng nốt`);
      }
    });
  }
}

test("chỉnh sửa: đổi tông, gấp đôi nhịp, dời vạch", () => {
  const doc = newDoc(melody(ODE), 60, 4);
  assert.equal(keyLabel(transposeDoc(doc, 5).key), "G");
  assert.equal(scaleTempo(doc, 2).bpm, 120);
  assert.equal(shiftBars(doc, -1).notes[0].s, 3);
  assert.equal(shiftBars(shiftBars(doc, -1), 1).notes[0].s, 0);
});

test("xuất MusicXML: mỗi ô nhịp đủ phách ở mọi khuông, thẻ đóng mở khớp", () => {
  for (const [B, spec] of [[4, EIGHTHS], [3, WALTZ]]) {
    for (const style of ["ballad", "waltz", "classical", "baroque", "folk"]) {
      const doc = { ...newDoc(melody(spec), 96, B), style };
      const { song, key } = arrange(doc, { title: "Thử <&> \"x\"", composer: "c" });
      const xml = arrangementToMusicXML(song, key);
      const divisions = Number(/<divisions>(\d+)/.exec(xml)[1]);
      const stack = [];
      for (const [, close, tag, , self] of xml.replace(/<[?!][^>]*>/g, "").matchAll(/<(\/?)([\w-]+)((?:\s[^<>]*?)?)(\/?)>/g)) {
        if (self) continue;
        if (close) assert.equal(stack.pop(), tag);
        else stack.push(tag);
      }
      assert.equal(stack.length, 0);
      const bars = [...xml.matchAll(/<measure [^>]*>([\s\S]*?)<\/measure>/g)];
      assert.equal(bars.length, song.measures.length * 4);
      for (const [, body] of bars) {
        const voices = {};
        for (const [, note] of body.matchAll(/<note>([\s\S]*?)<\/note>/g)) {
          if (note.includes("<chord/>")) continue;
          const v = note.match(/<voice>(\d)/)[1];
          voices[v] = (voices[v] ?? 0) + Number(note.match(/<duration>(\d+)/)[1]);
        }
        for (const d of Object.values(voices)) assert.equal(d, B * divisions);
      }
    }
  }
});

test("xuất MIDI: tiêu đề, số track, độ dài khối đúng", () => {
  const { song, key } = arrange(newDoc(melody(ODE), 100, 4), { title: "Ode", composer: "c" });
  const b = arrangementToMidi(song, key);
  const dv = new DataView(b.buffer);
  assert.equal(String.fromCharCode(...b.slice(0, 4)), "MThd");
  assert.equal(dv.getUint16(10), 5);
  let p = 14;
  let tracks = 0;
  while (p < b.length) {
    assert.equal(String.fromCharCode(...b.slice(p, p + 4)), "MTrk");
    p += 8 + dv.getUint32(p + 4);
    tracks++;
  }
  assert.equal(p, b.length);
  assert.equal(tracks, 5);
});
