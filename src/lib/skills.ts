/** Lịch ôn các điểm yếu (ngón, nhịp, ô nhịp). Chỉ tính toán, phần đọc ghi nằm ở api/skills. */
import { fingerSkill } from "@/lib/audio/advice";
import { parseSeq, STRINGS } from "@/lib/music";
import type { Song } from "@/content/songs";

export type SkillRow = { skill_key: string; accuracy: number; attempts: number; ease_factor: number; interval_days: number; next_review_date: string };

export const SKILL_KEY = /^(finger:[GDAE]:[0-4]l?|rhythm|bar:[a-z0-9-]{1,80}:\d{1,4}-\d{1,4})$/;
export const barKey = (song: string, from: number, to: number) => `bar:${song}:${from}-${to}`;

export type Skill = { kind: "finger"; string: number; finger: number; low: boolean } | { kind: "rhythm" } | { kind: "bar"; song: string; from: number; to: number };
export function parseSkill(key: string): Skill | null {
  if (!SKILL_KEY.test(key)) return null;
  const p = key.split(":");
  if (p[0] === "rhythm") return { kind: "rhythm" };
  if (p[0] === "finger") return { kind: "finger", string: STRINGS.findIndex((s) => s.id === p[1]), finger: Number(p[2][0]), low: p[2].endsWith("l") };
  const [from, to] = p[2].split("-").map(Number);
  return from <= to ? { kind: "bar", song: p[1], from, to } : null;
}

export const addDays = (day: string, n: number) => new Date(Date.parse(day + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);

/** Lịch ôn giãn cách kiểu SM-2. Tập thêm trước hạn chỉ cập nhật điểm, không đẩy lịch ra xa. */
export function review(prev: SkillRow | undefined, key: string, score: number, today: string): SkillRow {
  const q = score >= 90 ? 5 : score >= 75 ? 4 : score >= 60 ? 3 : 2;
  const accuracy = prev ? Number((prev.accuracy * 0.7 + score * 0.3).toFixed(1)) : score;
  const attempts = (prev?.attempts ?? 0) + 1;
  if (prev && q >= 3 && prev.next_review_date > today) return { ...prev, accuracy, attempts };
  const ease = Math.max(1.3, (prev?.ease_factor ?? 2.5) + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  const interval = q < 3 || !prev?.interval_days ? 1 : prev.interval_days === 1 ? 3 : Math.min(180, Math.round(prev.interval_days * ease));
  return { skill_key: key, accuracy, attempts, ease_factor: ease, interval_days: interval, next_review_date: addDays(today, interval) };
}

export type BarScore = { bar: number; score: number };
/**
 * Cập nhật các đoạn yếu của một bài sau một lượt chơi: đoạn đã lưu được chấm lại bằng điểm mới (đạt 90 thì thôi theo dõi),
 * đoạn yếu mới được thêm nếu không đè lên đoạn đang theo dõi.
 */
export function reviewBars(rows: SkillRow[], song: string, bars: BarScore[], weak: { from: number; to: number }[], today: string): { save: SkillRow[]; drop: string[] } {
  const by = new Map(bars.map((b) => [b.bar, b.score]));
  const mean = (from: number, to: number): number | null => {
    let sum = 0;
    for (let b = from; b <= to; b++) {
      const s = by.get(b);
      if (s === undefined) return null;
      sum += s;
    }
    return Math.round(sum / (to - from + 1));
  };
  const save: SkillRow[] = [];
  const drop: string[] = [];
  const kept: { from: number; to: number }[] = [];
  for (const r of rows) {
    const k = parseSkill(r.skill_key);
    if (k?.kind !== "bar" || k.song !== song) continue;
    const s = mean(k.from, k.to);
    if (s !== null && s >= 90) {
      drop.push(r.skill_key);
      continue;
    }
    kept.push(k);
    if (s !== null) save.push(review(r, r.skill_key, s, today));
  }
  for (const w of weak) {
    const s = mean(w.from, w.to);
    if (s === null || kept.some((k) => k.from <= w.to && w.from <= k.to)) continue;
    kept.push(w);
    save.push(review(undefined, barKey(song, w.from, w.to), s, today));
  }
  return { save, drop };
}

const EASY_FIRST = ["Cơ bản", "Sơ cấp", "Trung cấp", "Nâng cao"];
/** Bài dễ nhất dùng nhiều ngón đang yếu, để có chỗ tập đúng ngón đó. */
export function songForSkill(songs: Song[], key: string): Song | null {
  for (const tier of EASY_FIRST) {
    let best: Song | null = null;
    let top = 0;
    for (const s of songs) {
      if (s.difficulty !== tier) continue;
      const notes = s.measures.flatMap((m) => parseSeq(m.n)).flatMap((e) => (e.note ? [e.note] : []));
      const n = notes.filter((x) => fingerSkill(x) === key).length;
      const share = n / Math.max(1, notes.length);
      if (n >= 4 && share > top) {
        top = share;
        best = s;
      }
    }
    if (best && top >= 0.04) return best;
  }
  return null;
}
