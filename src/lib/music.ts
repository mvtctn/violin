/** Lý thuyết âm nhạc dùng chung (client + server): tên nốt, tần số, thế bấm violin, hợp âm. */

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT: Record<string, string> = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };
export const VN_NAMES: Record<string, string> = { C: "Đô", D: "Rê", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };

export function noteToMidi(note: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error("Nốt không hợp lệ: " + note);
  let name = m[1] + m[2];
  if (FLAT[name]) name = FLAT[name];
  return NAMES.indexOf(name) + (Number(m[3]) + 1) * 12;
}
export const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
export const noteToFreq = (note: string) => midiToFreq(noteToMidi(note));
export function midiToNote(midi: number): string {
  return NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}

/** Tần số → nốt gần nhất + độ lệch cent. */
export function freqToNote(freq: number) {
  const midiFloat = 69 + 12 * Math.log2(freq / 440);
  const midi = Math.round(midiFloat);
  return { midi, note: midiToNote(midi), cents: Math.round((midiFloat - midi) * 100) };
}

export function vnName(note: string) {
  const m = /^([A-G])([#b]?)/.exec(note);
  if (!m) return note;
  return VN_NAMES[m[1]] + (m[2] === "#" ? " thăng" : m[2] === "b" ? " giáng" : "");
}

/** Tên nốt theo ngôn ngữ: VI "Đô thăng" / EN "C♯". */
export function noteName(note: string, lang: "vi" | "en" = "vi") {
  if (lang === "vi") return vnName(note);
  const m = /^([A-G])([#b]?)/.exec(note);
  if (!m) return note;
  return m[1] + (m[2] === "#" ? "♯" : m[2] === "b" ? "♭" : "");
}
/** Nhãn dây theo ngôn ngữ. */
export const stringLabel = (i: number, lang: "vi" | "en" = "vi") => (lang === "vi" ? STRINGS[i].label : STRINGS[i].id);

/** Bốn dây buông violin. */
export const STRINGS = [
  { id: "G", note: "G3", label: "Sol", color: "#CFA55B" },
  { id: "D", note: "D4", label: "Rê", color: "#C55D8A" },
  { id: "A", note: "A4", label: "La", color: "#5FB3A1" },
  { id: "E", note: "E5", label: "Mi", color: "#F6EDDF" },
] as const;

export type Fingering = { string: 0 | 1 | 2 | 3; finger: 0 | 1 | 2 | 3 | 4; offset: number; low?: boolean; position: 1 | 3 | 7 | 11 };

/** Thế 1, rồi thế 3, 7, 11 cho các nốt cao dần trên dây Mi (tới E7). Trả null khi cao hơn E7. */
export function fingeringFor(note: string): Fingering | null {
  const midi = noteToMidi(note);
  if (!Number.isFinite(midi)) return null;
  const opens = STRINGS.map((s) => noteToMidi(s.note));
  if (midi < opens[0]) return { string: 0, finger: 0, offset: 0, position: 1 };
  for (let i = 3; i >= 0; i--) {
    const off = midi - opens[i];
    if (off >= 0 && off <= 6) {
      const finger = off === 0 ? 0 : off <= 2 ? 1 : off <= 4 ? 2 : 3;
      const low = off === 1 || off === 3;
      return { string: i as Fingering["string"], finger: finger as Fingering["finger"], offset: off, low, position: 1 };
    }
  }
  const offE = midi - opens[3];
  if (offE === 7) return { string: 3, finger: 4, offset: 7, position: 1 };
  if (offE > 24 || offE < 8) return null;
  if (offE > 17) {
    // Thế 11 (ngón 1 ở B6): Bb6..E7
    const finger: Fingering["finger"] = offE <= 19 ? 1 : offE <= 21 ? 2 : offE <= 23 ? 3 : 4;
    return { string: 3, finger, offset: offE, low: offE === 18 || offE === 20 || offE === 22, position: 11 };
  }
  if (offE > 12) {
    // Thế 7 (ngón 1 ở E6): F6..A6
    const finger: Fingering["finger"] = offE <= 14 ? 2 : offE <= 16 ? 3 : 4;
    return { string: 3, finger, offset: offE, low: offE === 13 || offE === 15, position: 7 };
  }
  // Thế 3 trên dây Mi cho C6..E6
  const finger: Fingering["finger"] = offE <= 9 ? 3 : 4;
  return { string: 3, finger, offset: offE, low: offE === 8 || offE === 11, position: 3 };
}

/** "D", "Bm", "F#m", "A7", "G" → các nốt MIDI của hợp âm (gốc ở quãng 4). */
export function chordMidis(symbol: string): number[] {
  const m = /^([A-G][#b]?)(m|7|maj7|m7|dim)?$/.exec(symbol.trim());
  if (!m) return [];
  const root = noteToMidi(m[1] + "3");
  const q = m[2] ?? "";
  const iv = q === "m" ? [0, 3, 7] : q === "7" ? [0, 4, 7, 10] : q === "m7" ? [0, 3, 7, 10] : q === "maj7" ? [0, 4, 7, 11] : q === "dim" ? [0, 3, 6] : [0, 4, 7];
  return iv.map((x) => root + x);
}

/** Chuỗi "A4:1 B4:0.5 R:1" → danh sách nốt (R = lặng). "A4:2~" = nối (tie) sang nốt kế tiếp. */
export type Ev = { note: string | null; beats: number; tie?: boolean };
export function parseSeq(seq: string): Ev[] {
  return seq
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => {
      const tie = t.endsWith("~");
      const [n, b] = (tie ? t.slice(0, -1) : t).split(":");
      return { note: n === "R" ? null : n, beats: b ? Number(b) : 1, ...(tie ? { tie } : {}) };
    });
}
