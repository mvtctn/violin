import { fingeringFor, noteToMidi, parseSeq } from "@/lib/music";
import { base, clamp, lerp, OPEN, smooth, stopY, STRING_LEN, type Pose } from "./motion";

/**
 * Hoạt hình sinh từ nốt nhạc: từ chuỗi "A4 B4 C#5:2" suy ra dây, ngón, hướng vĩ của từng nốt rồi dựng chuyển động.
 * Tay phải và tay trái luôn khớp với nốt đang kêu, nên dùng chung được cho bài tập bấm ngón, gam và bài nhạc.
 */
export type Stroke = "detache" | "staccato" | "martele";
export type Segment = {
  seq: string;
  /** Số nốt trên một hướng vĩ */
  slur?: number;
  stroke?: Stroke;
  /** Dây buông kêu nền cùng lúc (hợp âm hai dây) */
  drone?: string;
  /** Thế bấm 3 thay cho thế 1 */
  third?: boolean;
  /** Nghỉ một phách, nhấc vĩ đặt lại rồi bắt đầu câu mới bằng kéo xuống */
  fresh?: boolean;
};
export type MelodyNote = {
  t: number;
  dur: number;
  note: string;
  str: number;
  /** 0 = dây buông, 1..4 */
  finger: number;
  /** Nửa cung trên dây buông */
  off: number;
  dir: 1 | -1;
  /** Vị trí vĩ đầu và cuối nốt, tính từ gót */
  from: number;
  to: number;
  stroke: Stroke;
  /** Mặt phẳng dây của vĩ */
  plane: number;
  drone: number | null;
  third: boolean;
  segment: number;
};
export type Melody = { notes: MelodyNote[]; len: number; /** giây chuẩn bị trước nốt đầu */ lead: number; end: number; bpm: number; segments: Segment[]; /** giây bắt đầu của từng đoạn */ starts: number[] };

const FIRST = [2, 4, 5, 7];
const THIRD = [5, 7, 9, 10];
export const LEAD = 1.2;
const TAIL = 1.4;

function fingerOf(note: string, third: boolean): { str: number; finger: number; off: number } {
  const midi = noteToMidi(note) - 69;
  if (third) {
    const str = midi - OPEN[3] >= 5 ? 3 : midi - OPEN[2] >= 5 ? 2 : midi - OPEN[1] >= 5 ? 1 : 0;
    const off = midi - OPEN[str];
    return { str, off, finger: off <= 6 ? 1 : off <= 7 ? 2 : off <= 9 ? 3 : 4 };
  }
  const f = fingeringFor(note);
  if (!f) return { str: 3, finger: 4, off: Math.max(0, midi - OPEN[3]) };
  return { str: f.string, finger: f.finger, off: f.offset };
}

export function makeMelody(segments: Segment[], bpm: number, opts: { full?: boolean } = {}): Melody {
  const spb = 60 / bpm;
  const notes: MelodyNote[] = [];
  let t = LEAD;
  let s = opts.full ? 6 : 24;
  let dir: 1 | -1 = -1;
  let inBow = 0;
  let tied = false;
  const starts: number[] = [];
  segments.forEach((seg, k) => {
    inBow = 0;
    if (seg.fresh) {
      // Nghỉ một phách để nhấc vĩ về chỗ còn đủ lông cho câu mới
      t += spb;
      s = 24;
      dir = -1;
    }
    starts.push(t);
    const stroke = seg.stroke ?? "detache";
    const slur = seg.slur ?? 1;
    const evs = parseSeq(seg.seq);
    const drone = seg.drone ? OPEN.indexOf(noteToMidi(seg.drone) - 69) : null;
    evs.forEach((ev) => {
      const dur = ev.beats * spb;
      if (!ev.note) {
        t += dur;
        inBow = 0;
        return;
      }
      if (tied) {
        // Nốt nối: kéo tiếp cùng một vĩ
        const last = notes[notes.length - 1];
        last.dur += dur;
        t += dur;
        tied = !!ev.tie;
        return;
      }
      tied = !!ev.tie;
      if (inBow === 0) dir = dir === 1 ? -1 : 1;
      inBow = (inBow + 1) % slur;
      const f = fingerOf(ev.note, !!seg.third);
      // Nốt dài kéo vĩ dài; luôn kéo về giữa vĩ để không hết vĩ
      const span = opts.full ? 52 : stroke === "martele" ? 22 : stroke === "staccato" ? 7 : clamp(dur * 26, 5, 42) * (slur > 1 ? 0.55 : 1);
      const want = s + dir * span;
      const pull = slur > 1 || opts.full ? 0 : 0.35;
      const to = clamp(lerp(want, 32 + (dir * span) / 2, pull), 5, 60);
      notes.push({ t, dur, note: ev.note, ...f, dir, from: s, to, stroke, plane: drone === null ? f.str : (f.str + drone) / 2, drone, third: !!seg.third, segment: k });
      s = to;
      t += dur;
    });
  });
  return { notes, len: t + TAIL, lead: LEAD, end: t, bpm, segments, starts };
}

/** Chỉ số nốt đang kêu (hoặc sắp kêu); −1 khi chưa bắt đầu, −2 khi đã hết. */
export function noteAt(m: Melody, t: number): number {
  if (t < m.lead) return -1;
  if (t >= m.end) return -2;
  let lo = 0, hi = m.notes.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (m.notes[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

type Hand = { down: boolean; str: number; off: number }[];
const hands = new WeakMap<Melody, Hand[]>();

/** Bốn ngón trái của từng nốt: ngón thấp hơn vẫn giữ trên dây như khi tập thật. */
function handsOf(m: Melody): Hand[] {
  const had = hands.get(m);
  if (had) return had;
  const out = m.notes.map((n, k) => {
    const usual = n.third ? THIRD : FIRST;
    return [1, 2, 3, 4].map((f, i) => {
      let off = usual[i];
      if (f === n.finger) off = n.off;
      else {
        // Ngón chờ đúng chỗ của lần dùng gần nhất trên dây này (cao hay thấp)
        let best = 1e9;
        m.notes.forEach((q, j) => {
          const d = Math.abs(j - k) + (j < k ? 0.5 : 0);
          if (q.finger === f && q.str === n.str && q.third === n.third && d < best && d <= 8) {
            best = d;
            off = q.off;
          }
        });
        if (n.finger > 0 && f < n.finger) off = Math.min(off, n.off - (n.finger - f));
        if (n.finger > 0 && f > n.finger) off = Math.max(off, n.off + (f - n.finger));
      }
      return { down: n.finger >= f, str: n.str, off };
    });
  });
  hands.set(m, out);
  return out;
}

const handY = (h: Hand) => stopY(Math.min(h[0].off, 5)) + 0.6;
const lifts = new WeakMap<Melody, number>();
/** Độ nhấc ngón: bài càng nhanh ngón càng nhấc thấp. */
function liftOf(m: Melody) {
  const had = lifts.get(m);
  if (had) return had;
  const v = 1.5 * clamp(Math.min(...m.notes.map((n) => n.dur)) / 0.35, 0.45, 1);
  lifts.set(m, v);
  return v;
}

export function melodyPose(m: Melody, t: number): Pose {
  const p = base();
  const H = handsOf(m);
  const i = noteAt(m, t);
  const last = m.notes.length - 1;
  const k = i === -1 ? 0 : i === -2 ? last : i;
  const n = m.notes[k];
  const next = i === -1 ? n : i === -2 ? null : (m.notes[k + 1] ?? null);
  const prev = i === -1 ? null : (m.notes[k - 1] ?? null);

  /* --- Tay trái --- */
  const nt = next?.t ?? Infinity;
  // Ngón đi trước vĩ một chút
  const w = Math.min(0.2, (next && i >= 0 ? nt - n.t : 0.4) * 0.45);
  const go = next ? smooth(nt - w, nt - 0.01, t) : 0;
  const end = i === -2 ? smooth(m.end, m.end + 0.35, t) : 0;
  const cur = H[k];
  const reach = liftOf(m);
  const nex = i === -1 ? H[0] : next ? H[k + 1] : null;
  p.fingers = cur.map((a, f) => {
    const high = reach + f * 0.12;
    if (i === -1) return { y: stopY(a.off), str: a.str, lift: a.down ? high * (1 - go) : high, press: 0 };
    const b = nex ? nex[f] : a;
    const was = prev ? H[k - 1][f] : null;
    const y = lerp(stopY(a.off), stopY(b.off), go);
    const str = lerp(a.str, b.str, go);
    let lift: number;
    if (a.down && b.down) lift = a.str === b.str && Math.abs(a.off - b.off) < 0.01 ? 0 : 0.75 * Math.sin(Math.PI * go);
    else if (a.down) lift = 0;
    else {
      lift = high * (b.down && nex ? 1 - go : 1);
      // Vừa nhấc khỏi dây
      if (was?.down) lift *= smooth(n.t, n.t + Math.min(0.16, n.dur * 0.4), t);
    }
    if (end) lift = Math.max(lift, high * end);
    return { y, str, lift, press: 0 };
  });
  for (const f of p.fingers) f.press = 1 - smooth(0, 0.22, f.lift);
  p.handY = nex ? lerp(handY(cur), handY(nex), go) : handY(cur);

  /* --- Vĩ --- */
  if (i === -1) {
    p.bowS = n.from;
    p.bowPlane = n.plane;
    p.bowLift = 3 * (1 - smooth(0.25, m.lead - 0.15, t));
    p.level = 0;
    p.pitch = OPEN[n.str] + n.off;
    p.strings[n.str].stop = stopY(n.off);
    return p;
  }
  if (i === -2) {
    const back = smooth(m.end + 0.25, m.len, t);
    p.bowS = lerp(n.to, m.notes[0].from, back);
    p.bowPlane = lerp(n.plane, m.notes[0].plane, back);
    p.bowLift = 3 * smooth(m.end, m.end + 0.5, t);
    const ring = Math.exp(-(t - m.end) * 5) * (1 - smooth(m.end + 0.6, m.len, t));
    p.level = 0.5 * ring;
    p.strings[n.str].amp = 0.7 * ring;
    if (n.drone !== null) p.strings[n.drone].amp = 0.7 * ring;
    p.strings[n.str].stop = stopY(n.off);
    p.pitch = OPEN[n.str] + n.off;
    // Về đúng tư thế đầu vòng lặp
    p.handY = lerp(p.handY, handY(H[0]), back);
    p.fingers = p.fingers.map((f, q) => ({ ...f, y: lerp(f.y, stopY(H[0][q].off), back), str: lerp(f.str, H[0][q].str, back) }));
    return p;
  }
  const x = clamp((t - n.t) / n.dur);
  const run = n.stroke === "martele" ? 0.34 : n.stroke === "staccato" ? 0.42 : 1;
  const u = clamp(x / run);
  const e = 0.07;
  // Chậm lại ở hai đầu vĩ, giữa đi đều
  const trap = u < e ? (u * u) / (2 * e) : u > 1 - e ? 1 - e - (1 - u) ** 2 / (2 * e) : u - e / 2;
  p.bowS = lerp(n.from, n.to, clamp(trap / (1 - e)));
  const gap = next ? next.t - (n.t + n.dur) : 0;
  const rest = gap > 0.05 ? clamp((t - n.t - n.dur) / gap) : 0;
  if (rest > 0) p.bowS = lerp(n.to, next!.from, smooth(0.1, 0.9, rest));
  p.bowLift = rest > 0 ? 1.4 * Math.sin(Math.PI * rest) : 0;
  p.bowPlane = next ? lerp(n.plane, next.plane, smooth(nt - Math.min(0.16, n.dur * 0.4), nt + 0.0, t)) : n.plane;
  p.wrist = 0.25 * n.dir * Math.sin(Math.PI * u);
  const stopped = x > run;
  p.bowFlex = n.stroke === "detache" ? 0.2 : stopped ? 0.9 : 0.35;
  // Tiếng: đầy khi vĩ đi, tắt nhanh khi vĩ dừng
  const attack = 0.55 + 0.45 * smooth(0, Math.min(0.06 / n.dur, 0.4), x);
  const body = n.stroke === "martele" ? lerp(1, 0.6, u) : 0.85;
  const ring = stopped ? Math.exp(-(x - run) * n.dur * 14) : 1;
  const quiet = rest > 0 ? Math.exp(-(t - n.t - n.dur) * 8) : 1;
  p.level = body * attack * ring * quiet;
  p.pitch = OPEN[n.str] + n.off;
  p.strings[n.str] = { amp: 0.95 * p.level, mode: 0, stop: n.finger ? stopY(n.off) : STRING_LEN };
  if (n.drone !== null && n.drone !== n.str) p.strings[n.drone].amp = 0.9 * p.level;
  return p;
}
