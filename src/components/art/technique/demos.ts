import { songById } from "@/content/songs";
import { makeMelody, melodyPose, noteAt, type Melody, type Segment } from "./melody";
import { base, clamp, cueAt, cycles, hold, legato, lerp, mod, OPEN, poseAt, SCRIPTS, settle, smooth, type Pose, type TechId } from "./motion";

/**
 * Mọi hoạt hình trên sân khấu 3D, dưới một giao diện chung: 8 kỹ thuật, các bước vỡ lòng (tư thế, cầm vĩ, lên dây…)
 * và hoạt hình sinh từ nốt nhạc của bài tập hoặc bài hát ("song:twinkle").
 */
export type SkillId = "parts" | "posture" | "bowhold" | "tuning" | "contact" | "dynamics";
export type DrillId =
  | "fullbow"
  | "rhythm"
  | "crossing"
  | "astring"
  | "dstring"
  | "estring"
  | "reading"
  | "low2"
  | "articulation"
  | "position3"
  | "martele"
  | "doublestop";
export type DemoId = TechId | SkillId | DrillId | `song:${string}`;

export type ViewId = "bow" | "left" | "body";
type P3 = [number, number, number];
/** Trục mà góc máy hay điểm nhấn được tính theo: đàn, vĩ hoặc cả cảnh */
export type Frame = "rig" | "bow" | "world";
export type Shot = { pos: P3; look: P3; fov: number; frame?: Frame };
/** Khớp phát lực, được khoanh sáng */
export type Driver = "lwrist" | "lknuckle" | "ltip" | "rwrist" | "rindex";
export type Focus = { driver: Driver } | { rfinger: number } | { lfinger: number } | { at: P3; frame: Frame; size?: number };

export type Demo = {
  len: number;
  cues: number[];
  pose: (t: number) => Pose;
  cue: (t: number) => number;
  home: ViewId;
  views: ViewId[];
  shots?: Partial<Record<ViewId, Shot>>;
  /** Mỗi phụ đề một góc máy (thay cho góc máy của khung chính) */
  tour?: Shot[];
  focus?: (t: number) => Focus | null;
  melody?: Melody;
  /** Nhãn luôn gắn vào chỗ khoanh sáng, ở mọi góc máy */
  pinned?: boolean;
  /** Mốc trên dải cao độ, tính bằng nửa cung trên La 4; rỗng = không có tiếng nên không vẽ dải */
  guides: number[];
};

const ALL: ViewId[] = ["bow", "left", "body"];
const TECH_HOME: Record<TechId, ViewId> = { vibrato: "left", tremolo: "bow", trill: "left", spiccato: "bow", pizzicato: "bow", harmonic: "left", bariolage: "bow", shifting: "left" };
const TECH_GUIDES: Record<TechId, number[]> = { vibrato: [4], tremolo: [7, 9], trill: [2, 4], spiccato: [-2], pizzicato: [-7, 0, 5, 9], harmonic: [0, 12], bariolage: [0, 9], shifting: [2, 5] };
const TECH_DRIVER: Record<TechId, Driver> = { vibrato: "lwrist", tremolo: "rwrist", trill: "lknuckle", spiccato: "rwrist", pizzicato: "rindex", harmonic: "ltip", bariolage: "rwrist", shifting: "lwrist" };

const step = (cues: number[], t: number) => cues.reduce((k, c, i) => (t >= c ? i : k), 0);
/** 1 trong khoảng [a, b], vào và ra mềm */
const during = (a: number, b: number, t: number, ease = 0.8) => smooth(a, a + ease, t) * (1 - smooth(b - ease, b, t));

/* ---------- Các bước vỡ lòng ---------- */

/** Tham quan cây đàn: đàn dựng trước ngực, máy quay lần lượt tới từng bộ phận. */
const PARTS: { focus: Focus; shot: Shot }[] = [
  { focus: { at: [0, 42, 0], frame: "rig", size: 8 }, shot: { pos: [16, 47, 26], look: [0, 38, 0], fov: 34, frame: "rig" } },
  { focus: { at: [2.4, 37, 0], frame: "rig", size: 7 }, shot: { pos: [10, 41, 24], look: [0, 37, 0], fov: 34, frame: "rig" } },
  { focus: { at: [0, 20, 2.6], frame: "rig", size: 9 }, shot: { pos: [16, 16, 36], look: [0, 20, 1], fov: 38, frame: "rig" } },
  { focus: { at: [0, 0, 3.4], frame: "rig", size: 6.5 }, shot: { pos: [12, -9, 19], look: [0, 0.5, 2.5], fov: 36, frame: "rig" } },
  { focus: { at: [3.9, -0.4, 1.4], frame: "rig", size: 7 }, shot: { pos: [9, 6, 24], look: [1.5, 0, 1.5], fov: 36, frame: "rig" } },
  { focus: { at: [0, -6.9, 4.1], frame: "rig", size: 5 }, shot: { pos: [9, -14, 18], look: [0, -8, 3], fov: 36, frame: "rig" } },
  { focus: { at: [-4.6, -12.3, 2.8], frame: "rig", size: 9 }, shot: { pos: [-2, -8, 28], look: [-2, -11, 2], fov: 36, frame: "rig" } },
  { focus: { at: [-2.3, 0.7, 0], frame: "bow", size: 7 }, shot: { pos: [44, -10, 78], look: [-10, -24, 24], fov: 34, frame: "world" } },
];
const PART_TIME = 2.8;

const skills: Record<SkillId, () => Demo> = {
  parts: () => {
    const cues = PARTS.map((_, i) => i * PART_TIME);
    const len = PARTS.length * PART_TIME;
    return {
      len,
      cues,
      home: "body",
      views: ["body"],
      guides: [],
      tour: PARTS.map((p) => p.shot),
      cue: (t) => step(cues, t),
      focus: (t) => PARTS[step(cues, t)].focus,
      pose: () => ({ ...base(), raise: 0, chin: 0, bowRest: 1, bowLift: 6 }),
    };
  },

  posture: () => {
    const cues = [0, 2.4, 5, 7.4, 10, 13.4];
    return {
      len: 16.5,
      cues,
      home: "body",
      views: ["body", "left"],
      guides: [],
      shots: { body: { pos: [44, 22, 140], look: [5, -6, 12], fov: 36 }, left: { pos: [-16, 6, 26], look: [1, 25, -3], fov: 40, frame: "rig" } },
      cue: (t) => step(cues, t),
      focus: (t) => {
        const k = step(cues, t);
        if (k === 1) return { at: [0, -15.5, -1], frame: "rig", size: 12 };
        if (k === 2) return { at: [-4.6, -12.3, 3], frame: "rig", size: 12 };
        if (k === 3) return { driver: "lwrist" };
        if (k === 4) return { at: [0, 27, 0], frame: "rig", size: 11 };
        return null;
      },
      pose: (t) => {
        const p = base();
        p.raise = smooth(2.5, 4.7, t) * (1 - smooth(14.4, 16.3, t));
        p.chin = smooth(5.1, 6.3, t) * (1 - smooth(13.6, 14.5, t));
        p.leftOff = smooth(10.2, 11.2, t) * (1 - smooth(12.4, 13.3, t));
        // Lắc nhẹ cổ tay cho thấy tay trái không bóp cần đàn
        p.rock = 0.35 * during(7.6, 9.8, t) * (0.5 - 0.5 * Math.cos((t - 7.6) * 5.7));
        p.bowRest = 1;
        p.bowLift = 6;
        return p;
      },
    };
  },

  bowhold: () => {
    const cues = [0, 1.6, 3.8, 6, 8.2, 10.4, 14.2];
    // trỏ, giữa, áp út, út, cái
    const on = [6.2, 4, 4.35, 8.4, 1.8];
    return {
      len: 16,
      cues,
      home: "bow",
      views: ALL,
      guides: [],
      shots: {
        bow: { pos: [9, 11, 27], look: [1.5, 1.4, -1.5], fov: 32, frame: "bow" },
        left: { pos: [13, -13, -15], look: [0.5, 1.4, -1], fov: 36, frame: "bow" },
        body: { pos: [30, 14, 130], look: [4, -8, 14], fov: 36 },
      },
      cue: (t) => step(cues, t),
      focus: (t) => {
        const f = [null, 4, 1, 0, 3, null, null][step(cues, t)];
        return f === null ? null : { rfinger: f };
      },
      pose: (t) => {
        const p = base();
        const off = smooth(14.4, 15.6, t);
        p.grip = on.map((a) => Math.max(1 - settle(a, a + 0.9, t, 0.05), off));
        p.squeeze = during(10.5, 14.2, t, 0.5) * Math.sin((t - 10.5) * 3.4);
        p.violin = 0;
        p.raise = 1;
        p.chin = 0;
        p.leftBow = 1;
        p.bowShow = 1;
        p.bowLift = 6;
        return p;
      },
    };
  },

  tuning: () => {
    const cues = [0, 2.2, 5.6, 8.4];
    const len = 11;
    return {
      len,
      cues,
      home: "left",
      views: ALL,
      guides: [0, -1],
      shots: { left: { pos: [26, 52, 22], look: [3, 36, 0], fov: 36, frame: "rig" } },
      cue: (t) => step(cues, t),
      focus: () => ({ at: [4, 38.8, 0.1], frame: "rig", size: 6 }),
      pose: (t) => {
        const p = base();
        p.leftPeg = 1;
        // Vặn từng chút một, dừng lại nghe giữa các lần
        const k = 0.4 * smooth(2.5, 3.3, t) + 0.3 * smooth(3.9, 4.7, t) + 0.3 * smooth(6, 7.6, t);
        const back = smooth(10.2, 10.95, t);
        p.pegTurn = 0.7 * (k - back);
        p.pitch = -0.9 * (1 - k + back);
        const on = smooth(0.3, 0.6, t) * (1 - smooth(9.6, 10, t));
        p.bowS = legato(t, len / 2, 14, 50);
        p.bowLift = 2.4 * (1 - on);
        p.level = 0.8 * on;
        p.strings[2].amp = 0.9 * on;
        return p;
      },
    };
  },

  contact: () => {
    const cues = [0, 1.8, 3.6, 7.4, 11];
    return {
      len: 12.6,
      cues,
      home: "bow",
      views: ALL,
      guides: [0],
      cue: (t) => step(cues, t),
      focus: (t) => (step(cues, t) === 1 ? { rfinger: 0 } : step(cues, t) === 0 ? { at: [0.6, 3.2, 4.6], frame: "rig", size: 5 } : { driver: "rwrist" }),
      pose: (t) => {
        const p = base();
        const down = smooth(0.4, 1.5, t) * (1 - smooth(11.2, 12.2, t));
        p.bowLift = 4 * (1 - down);
        const weight = smooth(1.9, 3, t) * (1 - smooth(10.9, 11.3, t));
        p.bowFlex = 0.9 * weight;
        const a = clamp((t - 3.6) / 3.6), b = clamp((t - 7.4) / 3.6);
        // Đi đều, chỉ mềm ở hai đầu
        const ease = (x: number) => lerp(x, x * x * (3 - 2 * x), 0.35);
        p.bowS = lerp(10, 54, ease(a) - ease(b));
        const move = (x: number) => (x > 0 && x < 1 ? Math.min(1, x * 12, (1 - x) * 12) : 0);
        const v = Math.max(move(a), move(b));
        p.level = 0.8 * v;
        p.strings[2].amp = 0.95 * v;
        return p;
      },
    };
  },

  dynamics: () => {
    const cues = [0, 4, 7, 10];
    const len = 12.5;
    return {
      len,
      cues,
      home: "bow",
      views: ALL,
      guides: [5],
      cue: (t) => step(cues, t),
      focus: () => ({ driver: "rwrist" }),
      pose: (t) => {
        const p = base();
        hold(p, 0, 2, 2);
        hold(p, 1, 2, 4);
        hold(p, 2, 2, 5);
        const loud = smooth(3.8, 7, t) * (1 - smooth(9.8, 12, t));
        const ph = cycles([[0, 0.17], [4, 0.17], [7, 0.42], [9.8, 0.42], [12.5, 0.17]], t);
        // Làm tròn tổng số lượt vĩ để khép vòng lặp
        const total = cycles([[0, 0.17], [4, 0.17], [7, 0.42], [9.8, 0.42], [12.5, 0.17]], len);
        p.bowS = legato((ph * Math.round(total)) / total, 1, 8, 58);
        p.bowY = lerp(5.4, 1.7, loud);
        p.bowFlex = lerp(0, 1, loud);
        p.level = lerp(0.22, 1, loud);
        p.strings[2].amp = lerp(0.3, 1, loud);
        p.pitch = OPEN[2] + 5;
        return p;
      },
    };
  },
};

/* ---------- Bài tập sinh từ nốt nhạc ---------- */
type Drill = { bpm: number; home: ViewId; segments: Segment[]; full?: boolean };
const DRILLS: Record<DrillId, Drill> = {
  fullbow: { bpm: 60, home: "body", full: true, segments: [{ seq: "A4:3 A4:3 A4:3 A4:3" }] },
  rhythm: { bpm: 72, home: "bow", segments: [{ seq: "A4 A4 A4:2 D4 D4 D4:2 A4:4" }] },
  crossing: { bpm: 60, home: "body", segments: [{ seq: "G3:2 D4:2 A4:2 E5:2 A4:2 D4:2" }] },
  astring: { bpm: 60, home: "left", segments: [{ seq: "A4 B4 C#5 D5:2 C#5 B4 A4:2" }] },
  dstring: { bpm: 60, home: "left", segments: [{ seq: "D4 E4 F#4 G4:2 F#4 E4 D4:2" }] },
  estring: { bpm: 60, home: "left", segments: [{ seq: "E5 F#5 G#5 A5:2 G#5 F#5 E5:2" }] },
  reading: { bpm: 60, home: "left", segments: [{ seq: "E4 G4 B4 D5 F#5:2" }] },
  low2: { bpm: 56, home: "left", segments: [{ seq: "A4 B4 C#5:2" }, { seq: "A4 B4 C5:2 B4 A4:2" }] },
  articulation: {
    bpm: 72,
    home: "bow",
    segments: [
      { seq: "D4 E4 F#4 G4", slur: 4 },
      { seq: "D4 E4 F#4 G4 A4:2", stroke: "staccato", fresh: true },
    ],
  },
  position3: { bpm: 66, home: "left", segments: [{ seq: "A5 B5 C#6 D6:2 C#6 B5 A5:2", third: true }] },
  martele: { bpm: 72, home: "bow", segments: [{ seq: "G4 G4 B4 G4 D5 B4 G4:2", stroke: "martele" }] },
  doublestop: {
    bpm: 60,
    home: "bow",
    segments: [
      { seq: "D4:3", drone: "A4" },
      { seq: "E4:2 F#4:2 G4:2 F#4:2 E4:2", drone: "A4" },
    ],
  },
};

function fromMelody(m: Melody, home: ViewId): Demo {
  const pitches = [...new Set(m.notes.map((n) => OPEN[n.str] + n.off))].sort((a, b) => a - b);
  const span = Math.max(1.6, pitches[pitches.length - 1] - pitches[0]);
  // Bỏ bớt mốc nằm quá sát nhau để tên nốt không đè lên nhau
  const guides = pitches.filter((p, i, l) => i === 0 || i === l.length - 1 || (p - l[0] > span * 0.36 && l[l.length - 1] - p > span * 0.36 && !l.slice(0, i).some((q) => q - l[0] > span * 0.36 && p - q < span * 0.36)));
  const pose = (t: number) => melodyPose(m, t);
  return {
    len: m.len,
    // Mỗi nốt là một phụ đề, thêm một phụ đề mở đầu
    cues: [0, ...m.notes.map((n) => n.t)],
    cue: (t) => {
      const k = noteAt(m, t);
      return k === -1 ? 0 : k === -2 ? m.notes.length : k + 1;
    },
    pose,
    home,
    views: ALL,
    guides,
    melody: m,
    focus: (t) => {
      const k = noteAt(m, t);
      const n = k >= 0 ? m.notes[k] : null;
      return n?.finger ? { lfinger: n.finger - 1 } : null;
    },
  };
}

/** Câu mở đầu của bài hát, lấy thẳng từ bản nhạc: đủ ô nhịp cho khoảng 12 giây. */
export function songPhrase(id: string): { seq: string; bpm: number } | null {
  const s = songById(id);
  if (!s) return null;
  const out: string[] = [];
  let beats = 0;
  // Bài nhanh được kéo chậm lại cho dễ nhìn tay
  const bpm = Math.min(s.bpm, 76);
  for (const m of s.measures) {
    out.push(m.n);
    beats += s.beatsPerBar;
    if ((beats * 60) / bpm >= 11.5) break;
  }
  return { seq: out.join(" ").replace(/~$/, ""), bpm };
}

const HOME_SONG: Record<string, ViewId> = { canon: "body", "vivaldi-spring": "bow", "ave-maria": "body" };
const cache = new Map<DemoId, Demo>();

export function demoOf(id: DemoId): Demo {
  const had = cache.get(id);
  if (had) return had;
  let d: Demo;
  if (id in SCRIPTS) {
    const tech = id as TechId;
    d = { ...SCRIPTS[tech], pose: (t) => poseAt(tech, t), cue: (t) => cueAt(tech, t), home: TECH_HOME[tech], views: ALL, guides: TECH_GUIDES[tech], focus: () => ({ driver: TECH_DRIVER[tech] }) };
  } else if (id in skills) d = { ...skills[id as SkillId](), pinned: true };
  else if (id in DRILLS) {
    const q = DRILLS[id as DrillId];
    d = fromMelody(makeMelody(q.segments, q.bpm, { full: q.full }), q.home);
  } else {
    const song = id.slice(5);
    const q = songPhrase(song);
    if (!q) throw new Error(`Không có hoạt hình "${id}"`);
    d = fromMelody(makeMelody([{ seq: q.seq }], q.bpm), HOME_SONG[song] ?? "left");
  }
  const loop = d.pose;
  d = { ...d, pose: (t) => loop(mod(t, d.len)) };
  cache.set(id, d);
  return d;
}
