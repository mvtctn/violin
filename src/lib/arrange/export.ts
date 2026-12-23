/** Xuất bản phối ra tệp MIDI và tổng phổ MusicXML (mở được bằng MuseScore, Finale, Sibelius…). */
import type { PartNote, Song } from "@/content/songs";
import { noteToMidi, parseSeq } from "@/lib/music";
import { keyFifths, spellMidi } from "./harmony";
import type { MusicKey } from "./types";

/** Giai điệu violin dạng nốt liền (đã gộp dấu nối). */
export function violinNotes(song: Song): PartNote[] {
  const out: PartNote[] = [];
  let tied = false;
  song.measures.forEach((m, bar) => {
    let b = bar * song.beatsPerBar;
    for (const ev of parseSeq(m.n)) {
      if (ev.note) {
        const last = out[out.length - 1];
        const midi = noteToMidi(ev.note);
        if (tied && last && last.m === midi) last.d += ev.beats;
        else out.push({ s: b, d: ev.beats, m: midi, v: 92 });
      }
      tied = Boolean(ev.note && ev.tie);
      b += ev.beats;
    }
  });
  return out;
}

/* ---------------- MIDI (định dạng 1) ---------------- */
const TPQ = 480;
const vlq = (n: number) => {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
};
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const chunk = (id: string, body: number[]) => [...id].map((c) => c.charCodeAt(0)).concat(u32(body.length), body);
const meta = (type: number, data: number[]) => [0xff, type, ...vlq(data.length), ...data];
const utf8 = (s: string) => [...new TextEncoder().encode(s)];

export function arrangementToMidi(song: Song, key: MusicKey): Uint8Array<ArrayBuffer> {
  const us = Math.round(60_000_000 / song.bpm);
  const end = song.measures.length * song.beatsPerBar * TPQ;
  const conductor = [
    0, ...meta(0x03, utf8(song.title)),
    0, ...meta(0x51, [(us >> 16) & 255, (us >> 8) & 255, us & 255]),
    0, ...meta(0x58, [song.beatsPerBar, 2, 24, 8]),
    0, ...meta(0x59, [keyFifths(key) & 255, key.mode === "minor" ? 1 : 0]),
    ...vlq(end), ...meta(0x2f, []),
  ];
  const track = (name: string, program: number, ch: number, notes: PartNote[]) => {
    const evs: { t: number; on: boolean; m: number; v: number }[] = [];
    for (const n of notes) {
      const t = Math.round(n.s * TPQ);
      evs.push({ t, on: true, m: n.m, v: n.v ?? 72 }, { t: Math.max(t + 20, Math.round((n.s + n.d) * TPQ) - 10), on: false, m: n.m, v: 0 });
    }
    evs.sort((a, b) => a.t - b.t || Number(a.on) - Number(b.on));
    const body = [0, ...meta(0x03, utf8(name)), 0, 0xc0 | ch, program];
    let last = 0;
    for (const e of evs) {
      body.push(...vlq(e.t - last), (e.on ? 0x90 : 0x80) | ch, e.m, e.v);
      last = e.t;
    }
    body.push(...vlq(Math.max(0, end - last)), ...meta(0x2f, []));
    return chunk("MTrk", body);
  };
  const p = song.parts ?? { viola: [], piano: [], cello: [] };
  const harpsi = song.piano === "harpsichord";
  return Uint8Array.from([
    ...chunk("MThd", [0, 1, 0, 5, TPQ >> 8, TPQ & 255]),
    ...chunk("MTrk", conductor),
    ...track("Violin", 40, 0, violinNotes(song)),
    ...track("Viola", 41, 1, p.viola),
    ...track(harpsi ? "Harpsichord" : "Piano", harpsi ? 6 : 0, 2, p.piano),
    ...track("Cello", 42, 3, p.cello),
  ]);
}

/* ---------------- MusicXML ---------------- */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const DIV = 240; // đơn vị mỗi phách, chia hết cho liên ba, liên năm và móc bốn
type Written = { len: number; xml: string };
const PLAIN: [number, string, boolean][] = [
  [960, "whole", false], [720, "half", true], [480, "half", false], [360, "quarter", true], [240, "quarter", false], [180, "eighth", true],
  [120, "eighth", false], [90, "16th", true], [60, "16th", false], [45, "32nd", true], [30, "32nd", false], [15, "64th", false],
];
const TRIPLET: [number, string][] = [[320, "half"], [160, "quarter"], [80, "eighth"], [40, "16th"], [20, "32nd"]];
const tuplet = (len: number, type: string, actual: number, normal: number): Written => ({
  len,
  xml: `<type>${type}</type><time-modification><actual-notes>${actual}</actual-notes><normal-notes>${normal}</normal-notes></time-modification>`,
});
const plain = ([len, type, dot]: [number, string, boolean]): Written => ({ len, xml: `<type>${type}</type>${dot ? "<dot/>" : ""}` });

/** Tách trường độ (đơn vị DIV) thành các hình nốt, viết liên ba và liên năm khi cần. */
function written(ticks: number): Written[] {
  const triplet = TRIPLET.find(([len]) => len === ticks);
  if (triplet) return [tuplet(...triplet, 3, 2)];
  if (ticks === DIV / 5) return [tuplet(ticks, "16th", 5, 4)];
  const out: Written[] = [];
  let r = ticks;
  if (r % 15) {
    // Nốt thường nối sang một nốt liên ba, ví dụ 3⅔ phách
    for (const p of PLAIN) {
      const rest = TRIPLET.find(([len]) => len === r - p[0]);
      if (rest) return [plain(p), tuplet(...rest, 3, 2)];
    }
  }
  while (r >= 15) {
    const p = PLAIN.find(([len]) => len <= r)!;
    out.push(plain(p));
    r -= p[0];
  }
  // Phần lẻ quá nhỏ để thành hình nốt: dồn vào nốt cuối cho đủ ô nhịp
  if (r && out.length) out[out.length - 1].len += r;
  return out;
}

type Group = { s: number; d: number; ms: number[] };
/** Gom nốt cùng lúc thành hợp âm, cắt chồng lấn để viết được trên một khuông. */
function groups(notes: PartNote[]): Group[] {
  const out: Group[] = [];
  for (const n of [...notes].sort((a, b) => a.s - b.s || a.m - b.m)) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.s - n.s) < 1e-6) {
      if (!last.ms.includes(n.m)) last.ms.push(n.m);
      last.d = Math.max(last.d, n.d);
      continue;
    }
    if (last && last.s + last.d > n.s) last.d = n.s - last.s;
    out.push({ s: n.s, d: n.d, ms: [n.m] });
  }
  return out;
}

/** Hóa biểu đã mang dấu hóa: chỉ ghi <alter>, phần mềm ký âm tự quyết dấu bất thường. */
function pitchXml(m: number, key: MusicKey) {
  const g = /^([A-G])([#b]?)(-?\d)$/.exec(spellMidi(m, key))!;
  const alter = g[2] === "#" ? 1 : g[2] === "b" ? -1 : 0;
  return `<pitch><step>${g[1]}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${g[3]}</octave></pitch>`;
}

function voiceXml(gs: Group[], bar: number, B: number, key: MusicKey, voice: number, staff: number | null): string {
  const a = bar * B;
  const at = (beat: number) => Math.round((Math.min(a + B, Math.max(a, beat)) - a) * DIV);
  const tail = `<voice>${voice}</voice>`;
  const st = staff ? `<staff>${staff}</staff>` : "";
  let out = "";
  let cur = 0;
  const rest = (d: number) => {
    for (const w of written(d)) out += `<note><rest/><duration>${w.len}</duration>${tail}${w.xml}${st}</note>`;
  };
  for (const g of gs) {
    const s = at(g.s);
    const e = at(g.s + g.d);
    if (e <= s) continue;
    if (s > cur) rest(s - cur);
    let p = s;
    for (const w of written(e - s)) {
      const stop = p > s || g.s < a - 1e-3;
      const start = p + w.len < e || g.s + g.d > a + B + 1e-3;
      const tie = `${stop ? '<tie type="stop"/>' : ""}${start ? '<tie type="start"/>' : ""}`;
      const tied = stop || start ? `<notations>${stop ? '<tied type="stop"/>' : ""}${start ? '<tied type="start"/>' : ""}</notations>` : "";
      g.ms.forEach((m, i) => {
        out += `<note>${i ? "<chord/>" : ""}${pitchXml(m, key)}<duration>${w.len}</duration>${tie}${tail}${w.xml}${st}${tied}</note>`;
      });
      p += w.len;
    }
    cur = e;
  }
  if (cur < B * DIV) rest(B * DIV - cur);
  return out;
}

const KIND: Record<string, string> = { "": "major", m: "minor", "7": "dominant", dim: "diminished", m7: "minor-seventh", maj7: "major-seventh" };
function harmonyXml(chords: string, B: number) {
  const list = chords.split(" ");
  return list
    .map((c, i) => {
      const g = /^([A-G])([#b]?)(.*)$/.exec(c);
      if (!g) return "";
      const alter = g[2] === "#" ? 1 : g[2] === "b" ? -1 : 0;
      const off = (i * B * DIV) / list.length;
      return `<harmony><root><root-step>${g[1]}</root-step>${alter ? `<root-alter>${alter}</root-alter>` : ""}</root><kind text="${g[3]}">${KIND[g[3]] ?? "major"}</kind>${off ? `<offset>${off}</offset>` : ""}</harmony>`;
    })
    .join("");
}

export function arrangementToMusicXML(song: Song, key: MusicKey): string {
  const B = song.beatsPerBar;
  const parts = song.parts ?? { viola: [], piano: [], cello: [] };
  const attrs = (clef: string) =>
    `<attributes><divisions>${DIV}</divisions><key><fifths>${keyFifths(key)}</fifths><mode>${key.mode}</mode></key><time><beats>${B}</beats><beat-type>4</beat-type></time>${clef}</attributes>`;
  const clef = (sign: string, line: number, n?: number) => `<clef${n ? ` number="${n}"` : ""}><sign>${sign}</sign><line>${line}</line></clef>`;
  const tempo = `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${song.bpm}</per-minute></metronome></direction-type><sound tempo="${song.bpm}"/></direction>`;
  const last = song.measures.length - 1;
  const bars = (fn: (bar: number) => string) =>
    song.measures.map((_, i) => `<measure number="${i + 1}">${fn(i)}${i === last ? '<barline location="right"><bar-style>light-heavy</bar-style></barline>' : ""}</measure>`).join("\n");

  const vn = groups(violinNotes(song));
  const va = groups(parts.viola);
  const vc = groups(parts.cello);
  const rh = groups(parts.piano.filter((n) => n.h !== "L"));
  const lh = groups(parts.piano.filter((n) => n.h === "L"));
  const harpsi = song.piano === "harpsichord";
  const names = ["Violin", "Viola", harpsi ? "Harpsichord" : "Piano", "Cello"];

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
<work><work-title>${esc(song.title)}</work-title></work>
<identification><creator type="composer">${esc(song.composer)}</creator><encoding><software>Violit</software></encoding></identification>
<part-list>${names.map((n, i) => `<score-part id="P${i + 1}"><part-name>${n}</part-name></score-part>`).join("")}</part-list>
<part id="P1">
${bars((i) => (i ? "" : attrs(clef("G", 2)) + tempo) + harmonyXml(song.measures[i].c, B) + voiceXml(vn, i, B, key, 1, null))}
</part>
<part id="P2">
${bars((i) => (i ? "" : attrs(clef("C", 3))) + voiceXml(va, i, B, key, 1, null))}
</part>
<part id="P3">
${bars((i) => (i ? "" : attrs(`<staves>2</staves>${clef("G", 2, 1)}${clef("F", 4, 2)}`)) + voiceXml(rh, i, B, key, 1, 1) + `<backup><duration>${B * DIV}</duration></backup>` + voiceXml(lh, i, B, key, 2, 2))}
</part>
<part id="P4">
${bars((i) => (i ? "" : attrs(clef("F", 4))) + voiceXml(vc, i, B, key, 1, null))}
</part>
</score-partwise>`;
}
