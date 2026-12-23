/**
 * Lời khuyên và chỗ cần tập, suy ra từ kết quả từng nốt bằng quy tắc cố định.
 * Trả về mã + số liệu, phần chữ nằm ở từ điển (`adv.*`).
 */
import { fingeringFor, midiToNote, noteToMidi, parseSeq, STRINGS } from "@/lib/music";
import type { Song } from "@/content/songs";
import type { NoteAnalysis } from "./analyze-core";
import { LEVELS, median, type GradedNote, type GradeLevel, type NoteResult } from "./grade";

export type Advice = { key: string; params?: Record<string, string | number>; /** Nốt nhắc tới, để giao diện viết theo ngôn ngữ. */ notes?: Record<string, string>; string?: number };
export type BarNote = GradedNote & { note: string; bar: number };
export type BarRange = { from: number; to: number; score: number };

/** Các nốt của bài kèm giờ và số ô (từ 0); `spb` là giây mỗi phách. */
export function barNotes(song: Song, spb: number): BarNote[] {
  const out: BarNote[] = [];
  let held: string | null = null;
  song.measures.forEach((m, bar) => {
    let t = bar * song.beatsPerBar * spb;
    for (const e of parseSeq(m.n)) {
      if (e.note) out.push({ note: e.note, midi: noteToMidi(e.note), t, dur: e.beats * spb, bar, tied: held === e.note });
      held = e.tie ? e.note : null;
      t += e.beats * spb;
    }
  });
  return out;
}

/** Kết quả phân tích bản ghi → cùng dạng với kết quả chấm trực tiếp, để dùng chung lời khuyên. */
export function fromAnalysis(notes: NoteAnalysis[], level: GradeLevel): NoteResult[] {
  const lv = LEVELS[level];
  return notes.map((n) => {
    const base = { cents: null, onset: null, drift: null, heard: null, score: 0 };
    if (n.detectedMidi === null) return { ...base, status: "missed" };
    const off = n.centsOff / 100;
    if (Math.abs(off) >= 0.8) return { ...base, status: Math.abs(off) > 6 && Math.abs(off - 12 * Math.round(off / 12)) < 0.8 ? "octave" : "wrong", heard: Math.round(n.detectedMidi) };
    const ok = Math.abs(n.centsOff) <= lv.cents;
    const onset = n.held ? null : n.timingMs / 1000;
    const timing = onset === null || Math.abs(onset) <= lv.onset ? 1 : Math.abs(onset) <= lv.onset * 2 ? 0.85 : 0.7;
    return { ...base, status: ok ? "good" : off < 0 ? "flat" : "sharp", cents: n.centsOff, onset, score: (ok ? 1 : 0.5) * timing };
  });
}

/** Mã kỹ năng của một nốt: dây + ngón, `l` là ngón đặt thấp. */
export function fingerSkill(note: string): string | null {
  const f = fingeringFor(note);
  return f && f.position === 1 ? `finger:${STRINGS[f.string].id}:${f.finger}${f.low && f.finger ? "l" : ""}` : null;
}

const heardRight = (r: NoteResult) => r.cents !== null;
const played = (r: NoteResult) => r.status !== "skipped";

export function advise(notes: BarNote[], results: NoteResult[], level: GradeLevel, max = 3): Advice[] {
  const lv = LEVELS[level];
  const rows = notes.map((n, i) => ({ n, r: results[i], f: fingeringFor(n.note) })).filter((x) => x.r && played(x.r));
  const out: (Advice & { weight: number })[] = [];
  const add = (weight: number, a: Advice) => out.push({ ...a, weight });
  const share = (n: number) => n / rows.length;

  const missed = rows.filter((x) => x.r.status === "missed");
  if (rows.length && share(missed.length) > 0.6) return [{ key: "adv.noSound" }];
  if (rows.length < 4) return [];

  // Cả bài lệch cùng một phía trên nhiều dây: đàn chưa lên dây, không phải lỗi ngón
  const pitched = rows.filter((x) => heardRight(x.r));
  const bias = pitched.length >= 6 ? median(pitched.map((x) => x.r.cents!)) : 0;
  const sameSide = pitched.filter((x) => Math.sign(x.r.cents!) === Math.sign(bias)).length;
  const strings = new Set(pitched.map((x) => x.f?.string));
  const outOfTune = Math.abs(bias) >= 15 && strings.size >= 2 && sameSide >= pitched.length * 0.8;
  if (outOfTune) add(3, { key: bias > 0 ? "adv.allSharp" : "adv.allFlat", params: { c: Math.round(Math.abs(bias)) } });

  // Dây buông không có ngón bấm, lệch là do dây
  for (let s = 0; s < 4 && !outOfTune; s++) {
    const open = pitched.filter((x) => x.f?.string === s && x.f.finger === 0);
    if (open.length < 2) continue;
    const c = median(open.map((x) => x.r.cents!));
    if (Math.abs(c) >= 15) add(2.5, { key: c > 0 ? "adv.openSharp" : "adv.openFlat", params: { c: Math.round(Math.abs(c)) }, string: s });
  }

  // Từng ngón trên từng dây lệch đều một phía
  const groups = new Map<string, typeof pitched>();
  for (const x of pitched) {
    const k = fingerSkill(x.n.note);
    if (k && x.f!.finger > 0) groups.set(k, [...(groups.get(k) ?? []), x]);
  }
  const fingers = [...groups.values()]
    .filter((g) => g.length >= 2)
    .map((g) => ({ g, c: median(g.map((x) => x.r.cents!)) - (outOfTune ? bias : 0) }))
    .filter(({ g, c }) => Math.abs(c) >= Math.max(15, lv.cents * 0.6) && g.filter((x) => Math.sign(x.r.cents! - (outOfTune ? bias : 0)) === Math.sign(c)).length >= g.length * 0.75)
    .sort((a, b) => Math.abs(b.c) * b.g.length - Math.abs(a.c) * a.g.length);
  for (const { g, c } of fingers.slice(0, 2)) {
    add(1 + share(g.length) * 3, { key: c > 0 ? "adv.fingerSharp" : "adv.fingerFlat", params: { f: g[0].f!.finger, c: Math.round(Math.abs(c)), n: g.length }, notes: { note: g[0].n.note }, string: g[0].f!.string });
  }

  const octave = rows.filter((x) => x.r.status === "octave");
  if (octave.length >= 2) add(1.5 + share(octave.length) * 3, { key: "adv.octave", params: { n: octave.length } });

  // Cùng một nốt bị kéo thành cùng một nốt khác: thường là quên dấu hóa hoặc nhớ nhầm ngón
  const swaps = new Map<string, { want: string; got: number; n: number }>();
  for (const { n, r } of rows) {
    if (r.status !== "wrong" || r.heard === null) continue;
    const k = `${n.midi}>${r.heard}`;
    swaps.set(k, { want: n.note, got: r.heard, n: (swaps.get(k)?.n ?? 0) + 1 });
  }
  const swap = [...swaps.values()].sort((a, b) => b.n - a.n)[0];
  if (swap && swap.n >= 2) add(1.5 + share(swap.n) * 4, { key: "adv.wrongNote", params: { n: swap.n }, notes: { want: swap.want, got: midiToNote(swap.got) } });

  const onsets = rows.flatMap((x) => (x.r.onset === null ? [] : [x.r.onset]));
  if (onsets.length >= 6) {
    const mid = median(onsets);
    const spread = median(onsets.map((o) => Math.abs(o - mid))) * 1.48;
    const ms = Math.round(Math.abs(mid) * 1000);
    if (mid < -lv.onset * 0.4) add(1.8, { key: "adv.rushing", params: { ms } });
    else if (mid > lv.onset * 0.4) add(1.8, { key: "adv.dragging", params: { ms } });
    else if (spread > lv.onset * 0.6) add(1.4, { key: "adv.uneven", params: { ms: Math.round(spread * 1000) } });
  }

  // Nốt ngắn hỏng nhiều hơn hẳn nốt dài: tốc độ đang quá sức
  const bad = (v: typeof rows) => v.filter((x) => x.r.score < 0.5).length / Math.max(1, v.length);
  const cut = median(rows.map((x) => x.n.dur));
  const short = rows.filter((x) => x.n.dur < cut * 0.75 || x.n.dur < 0.3);
  const long = rows.filter((x) => !short.includes(x));
  if (short.length >= 6 && long.length >= 4 && bad(short) > 0.4 && bad(short) > bad(long) * 1.6) add(2, { key: "adv.tooFast", params: { p: Math.round(bad(short) * 100) } });

  const held = rows.filter((x) => x.r.drift !== null);
  const drift = held.filter((x) => Math.abs(x.r.drift!) > 20);
  if (drift.length >= 3 && drift.length > held.length * 0.3) add(1.2, { key: "adv.drift", params: { n: drift.length } });
  if (share(missed.length) > 0.2) add(1.6, { key: "adv.missed", params: { n: missed.length } });

  if (!out.length) {
    const good = rows.filter((x) => x.r.status === "good").length;
    return share(good) >= 0.85 ? [{ key: level === "hard" ? "adv.great" : "adv.levelUp" }] : [{ key: "adv.scattered" }];
  }
  return out
    .sort((a, b) => b.weight - a.weight)
    .slice(0, max)
    .map((a) => ({ key: a.key, params: a.params, notes: a.notes, string: a.string }));
}

/** Các đoạn yếu nhất, gộp ô liền nhau thành đoạn tối đa 4 ô. Đánh số ô từ 0. */
export function weakBars(notes: BarNote[], results: NoteResult[], max = 3): BarRange[] {
  const bars = new Map<number, number[]>();
  notes.forEach((n, i) => {
    if (results[i] && played(results[i])) bars.set(n.bar, [...(bars.get(n.bar) ?? []), results[i].score]);
  });
  const avg = [...bars].map(([bar, v]) => ({ bar, n: v.length, s: v.reduce((a, b) => a + b, 0) / v.length })).sort((a, b) => a.bar - b.bar);
  const out: (BarRange & { lost: number })[] = [];
  for (const b of avg.filter((x) => x.s < 0.75)) {
    const last = out[out.length - 1];
    const lost = (1 - b.s) * b.n;
    if (last && last.to === b.bar - 1 && last.to - last.from < 3) {
      last.score = (last.score * (last.to - last.from + 1) + b.s) / (last.to - last.from + 2);
      last.to = b.bar;
      last.lost += lost;
    } else out.push({ from: b.bar, to: b.bar, score: b.s, lost });
  }
  return out
    .sort((a, b) => b.lost - a.lost)
    .slice(0, max)
    .sort((a, b) => a.from - b.from)
    .map(({ from, to, score }) => ({ from, to, score: Math.round(score * 100) }));
}

export type SkillScore = { skillKey: string; score: number };

/** Điểm theo kỹ năng để lưu: từng ngón có đủ nốt, và nhịp. */
export function skillScores(notes: BarNote[], results: NoteResult[], rhythm: number | null): SkillScore[] {
  const by = new Map<string, number[]>();
  notes.forEach((n, i) => {
    const r = results[i];
    const k = fingerSkill(n.note);
    if (!r || !played(r) || !k) return;
    // Tính theo số cent chứ không theo mức chấm: chấm dễ thì ngón lệch vẫn phải được nhắc ôn. Nhịp có mục riêng
    by.set(k, [...(by.get(k) ?? []), r.cents === null ? 0 : Math.max(0, 100 - Math.max(0, Math.abs(r.cents) - 10) * 1.6)]);
  });
  const out = [...by].filter(([, v]) => v.length >= 3).map(([skillKey, v]) => ({ skillKey, score: Math.round(v.reduce((a, b) => a + b, 0) / v.length) }));
  if (rhythm !== null) out.push({ skillKey: "rhythm", score: rhythm });
  return out;
}
