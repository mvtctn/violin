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
  { id: "G", note: "G3", label: "Sol", color: "#e0a040" },
  { id: "D", note: "D4", label: "Rê", color: "#d9734e" },
  { id: "A", note: "A4", label: "La", color: "#5fb3a1" },
  { id: "E", note: "E5", label: "Mi", color: "#6c8fe0" },
] as const;

export type Fingering = { string: 0 | 1 | 2 | 3; finger: 0 | 1 | 2 | 3 | 4; offset: number; low?: boolean };

/** Thế bấm thứ nhất: chọn dây cao nhất mà nốt nằm trong khoảng 0..6 bán cung (ngón 4 = 7 khi cần). */
export function fingeringFor(note: string): Fingering | null {
  const midi = noteToMidi(note);
  const opens = STRINGS.map((s) => noteToMidi(s.note));
  for (let i = 3; i >= 0; i--) {
    const off = midi - opens[i];
    if (off >= 0 && off <= 6) {
      const finger = off === 0 ? 0 : off <= 2 ? 1 : off <= 4 ? 2 : 3;
      const low = off === 1 || off === 3;
      return { string: i as Fingering["string"], finger: finger as Fingering["finger"], offset: off, low };
    }
  }
  const off = midi - opens[3];
  if (off === 7) return { string: 3, finger: 4, offset: 7 };
  return null;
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

/** Chuỗi "A4:1 B4:0.5 R:1" → danh sách nốt (R = lặng). */
export type Ev = { note: string | null; beats: number };
export function parseSeq(seq: string): Ev[] {
  return seq
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => {
      const [n, b] = t.split(":");
      return { note: n === "R" ? null : n, beats: b ? Number(b) : 1 };
    });
}
