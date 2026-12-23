/**
 * Bộ chấm chung cho mọi chỗ dùng micro. Chỉ tính toán, không đụng trình duyệt nên kiểm thử được:
 * từ các mẫu cao độ theo giờ của bài → từng nốt đúng hay lệch bao nhiêu cent, vào sớm hay trễ, có giữ vững không.
 */
export type GradeLevel = "easy" | "medium" | "hard";
/** `cents`: lệch tối đa vẫn tính đúng; `onset`: vào nốt lệch tối đa (giây); `hold`: phần nốt phải nghe ra đúng cao độ. */
export const LEVELS: Record<GradeLevel, { cents: number; onset: number; hold: number }> = {
  easy: { cents: 50, onset: 0.2, hold: 0.3 },
  medium: { cents: 30, onset: 0.13, hold: 0.45 },
  hard: { cents: 18, onset: 0.08, hold: 0.6 },
};

/** Một lần micro đo: `t` là giây trong bài, `midi` là cao độ lẻ (null = không nghe thấy nốt). */
export type PitchSample = { t: number; midi: number | null };
export type GradedNote = { t: number; dur: number; midi: number; tied?: boolean };
export type NoteStatus = "good" | "flat" | "sharp" | "octave" | "wrong" | "missed" | "skipped";
export type NoteResult = {
  status: NoteStatus;
  /** Lệch cao độ, dương = cao. Chỉ có khi nghe ra đúng nốt. */
  cents: number | null;
  /** Vào nốt sớm (âm) hay trễ (dương), giây. Null khi không đo được, ví dụ nốt lặp kéo liền. */
  onset: number | null;
  /** Cao độ trôi từ nửa đầu sang nửa sau của nốt, cent. Rung ngón không làm số này lớn. */
  drift: number | null;
  /** Nốt nghe thấy khi kéo nhầm. */
  heard: number | null;
  /** 0..1 */
  score: number;
};

/** Cùng một nốt với mức lệch tới đây (bán cung); xa hơn là bấm sang nốt khác. */
const SAME_NOTE = 0.8;
const EARLY = 0.25;

export const median = (v: number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  const k = s.length >> 1;
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
};

/** Vị trí mẫu đầu tiên có giờ >= t. */
function from(samples: PitchSample[], t: number): number {
  let lo = 0;
  let hi = samples.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export const skippedNote = (): NoteResult => ({ status: "skipped", cents: null, onset: null, drift: null, heard: null, score: 0 });

/** Lúc nốt bắt đầu vang so với bản nhạc. Cần hai mẫu liền nhau để một mẫu nhiễu không tính là vào nốt. */
function onsetOf(note: GradedNote, prev: GradedNote | undefined, samples: PitchSample[]): number | null {
  if (note.tied) return null;
  const start = note.t - Math.min(EARLY, prev ? prev.dur * 0.6 : EARLY);
  const end = note.t + Math.min(note.dur, 0.6);
  const on = (s?: PitchSample) => !!s && s.midi !== null && Math.abs(s.midi - note.midi) < SAME_NOTE;
  const i0 = from(samples, start);
  // Nốt đã vang sẵn từ trước cửa sổ (nốt lặp kéo liền): không biết vào lúc nào
  if (on(samples[i0]) && on(samples[i0 + 1])) return null;
  for (let i = i0 + 1; i + 1 < samples.length && samples[i].t < end; i++) {
    if (on(samples[i]) && on(samples[i + 1])) return samples[i].t - note.t;
  }
  return null;
}

/** Chấm một nốt. `offset` là độ trễ còn lại (giây) đã biết của cả buổi, được trừ khỏi giờ vào nốt. */
export function gradeNote(notes: GradedNote[], i: number, samples: PitchSample[], level: GradeLevel, offset = 0): NoteResult {
  const lv = LEVELS[level];
  const note = offset ? { ...notes[i], t: notes[i].t + offset } : notes[i];
  const prev = notes[i - 1];
  const onset = onsetOf(note, prev, samples);
  const trim = Math.min(0.06, note.dur * 0.2);
  // Vào trễ thì chấm phần nốt đã vang; cuối nốt bỏ một đoạn ngắn vì tay đã chuyển sang nốt sau
  const begin = Math.min(note.t + note.dur * 0.6, note.t + Math.max(0, onset ?? 0) + trim);
  const end = note.t + note.dur - trim;
  const body = samples.slice(from(samples, begin), from(samples, end));
  if (body.length < 2) return skippedNote();

  const diffs = body.flatMap((s) => (s.midi === null ? [] : [s.midi - note.midi]));
  const near = diffs.filter((d) => Math.abs(d) < SAME_NOTE);
  const need = body.length * lv.hold;
  const base = { cents: null, onset: null, drift: null, heard: null, score: 0 };
  if (near.length >= Math.max(1, need)) {
    const cents = median(near) * 100;
    const half = near.length >> 1;
    const drift = near.length >= 12 ? (median(near.slice(-half)) - median(near.slice(0, half))) * 100 : null;
    const ok = Math.abs(cents) <= lv.cents;
    const late = onset === null ? 0 : Math.abs(onset);
    const timing = late <= lv.onset ? 1 : late <= lv.onset * 2 ? 0.85 : 0.7;
    return { status: ok ? "good" : cents < 0 ? "flat" : "sharp", cents: Math.round(cents), onset, drift: drift === null ? null : Math.round(drift), heard: null, score: (ok ? 1 : 0.5) * timing };
  }
  const octave = diffs.filter((d) => Math.abs(d) > 6 && Math.abs(d - 12 * Math.round(d / 12)) < SAME_NOTE);
  if (octave.length && near.length + octave.length >= need) return { ...base, status: "octave", heard: Math.round(note.midi + median(octave)) };
  if (diffs.length && diffs.length >= need) return { ...base, status: "wrong", heard: Math.round(note.midi + median(diffs)) };
  return { ...base, status: "missed" };
}

export type Grade = {
  notes: NoteResult[];
  /** 0..100, null khi không có nốt nào để chấm. */
  score: number | null;
  /** Phần trăm nốt đúng cao độ. */
  pitch: number;
  /** Phần trăm nốt vào đúng lúc, null khi không đo được. */
  rhythm: number | null;
  /** Độ trễ đã tự bù (giây). */
  offset: number;
};

/**
 * Chấm cả lượt chơi. Máy chưa đo độ trễ micro (`calibrated` = false) thì lấy độ trễ chung của chính lượt chơi
 * làm mốc, để người chơi không bị báo trễ oan vì thiết bị.
 */
export function gradeRun(notes: GradedNote[], samples: PitchSample[], opts: { level: GradeLevel; skipped?: boolean[]; calibrated?: boolean }): Grade {
  const run = (offset: number) => notes.map((_, i) => (opts.skipped?.[i] ? skippedNote() : gradeNote(notes, i, samples, opts.level, offset)));
  let offset = 0;
  let res = run(0);
  if (!opts.calibrated) {
    const on = res.flatMap((r) => (r.onset === null ? [] : [r.onset]));
    if (on.length >= 4) {
      offset = Math.max(0, Math.min(0.25, median(on)));
      if (offset > 0.015) res = run(offset);
      else offset = 0;
    }
  }
  const done = res.filter((r) => r.status !== "skipped");
  const timed = done.filter((r) => r.onset !== null);
  const pct = (n: number, d: number) => Math.round((n / d) * 100);
  return {
    notes: res,
    score: done.length ? pct(done.reduce((s, r) => s + r.score, 0), done.length) : null,
    pitch: done.length ? pct(done.filter((r) => r.status === "good").length, done.length) : 0,
    rhythm: timed.length >= 3 ? pct(timed.filter((r) => Math.abs(r.onset!) <= LEVELS[opts.level].onset).length, timed.length) : null,
    offset,
  };
}

/**
 * Tua giữa chừng: nốt bị nhảy qua (hoặc bị cắt ngang) không tính điểm,
 * nốt từ vị trí mới trở đi được chấm lại từ đầu, nốt đã chơi trước đó giữ nguyên.
 */
export function skippedAfterSeek(skipped: boolean[], notes: { t: number; dur: number }[], from: number, to: number): boolean[] {
  return skipped.map((s, i) => {
    const n = notes[i];
    if (n.t >= to - 0.02) return false;
    return n.t + n.dur > Math.min(from, to) + 1e-6 ? true : s;
  });
}
