/** Trả nội dung giáo trình / bài nhạc / huy hiệu theo ngôn ngữ (EN ghép lên dữ liệu VI gốc, giữ nguyên cấu trúc & đáp án). */
import type { Lang } from "@/i18n/dict";
import { BADGES, LEVELS, RANKS, type Exercise, type Lesson, type Level, type Step } from "./curriculum";
import { SONGS, type Song } from "./songs";
import { BADGES_EN, LESSONS_EN, LEVELS_EN, RANKS_EN } from "./en";
import { REPERTOIRE_EN } from "./repertoire/en";

function lessonEN(l: Lesson): Lesson {
  const tr = LESSONS_EN[l.id];
  if (!tr) return l;
  const steps = l.steps.map((s, i) => {
    const e = tr.steps[i];
    if (!e) return s;
    const out = { ...s } as Record<string, unknown>;
    for (const k of ["title", "body", "text", "caption"] as const) if (e[k] !== undefined && k in out) out[k] = e[k];
    return out as Step;
  });
  let exercise: Exercise = l.exercise;
  const ex = tr.exercise;
  if (ex) {
    const o = { ...l.exercise } as Record<string, unknown>;
    if (ex.title && "title" in o) o.title = ex.title;
    if (ex.prompt && "prompt" in o) o.prompt = ex.prompt;
    if (ex.questions && l.exercise.type === "quiz")
      o.questions = l.exercise.questions.map((q, i) => ({ ...q, ...(ex.questions![i] ?? {}) }));
    exercise = o as Exercise;
  }
  return { ...l, title: tr.title, summary: tr.summary, steps, exercise };
}

const cache: Partial<Record<Lang, Level[]>> = {};
export function levelsFor(lang: Lang): Level[] {
  if (lang === "vi") return LEVELS;
  return (cache[lang] ??= LEVELS.map((lv) => {
    const tr = LEVELS_EN[lv.id];
    return { ...lv, title: tr?.title ?? lv.title, tier: tr?.tier ?? lv.tier, description: tr?.description ?? lv.description, lessons: lv.lessons.map(lessonEN) };
  }));
}
export const allLessonsFor = (lang: Lang) => levelsFor(lang).flatMap((l) => l.lessons.map((ls) => ({ ...ls, levelId: l.id })));
export const lessonFor = (id: string, lang: Lang) => allLessonsFor(lang).find((l) => l.id === id);
export const levelFor = (id: string, lang: Lang) => levelsFor(lang).find((l) => l.id === id);

export function songFor(s: Song, lang: Lang): Song {
  if (lang === "vi") return s;
  const tr = REPERTOIRE_EN[s.id];
  return tr ? ({ ...s, ...tr } as Song) : s;
}
export const songsFor = (lang: Lang) => SONGS.map((s) => songFor(s, lang));

export function rankTitle(index: number, lang: Lang) {
  return lang === "en" ? (RANKS_EN[index] ?? RANKS[index].title) : RANKS[index].title;
}
export function rankForLang(xp: number, lang: Lang) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  const cur = RANKS[i];
  const next = RANKS[i + 1];
  return { index: i, title: rankTitle(i, lang), from: cur.xp, to: next?.xp ?? cur.xp, next: next ? rankTitle(i + 1, lang) : null };
}
export const ranksFor = (lang: Lang) => RANKS.map((r, i) => ({ ...r, title: rankTitle(i, lang) }));

export function badgesFor(lang: Lang) {
  if (lang === "vi") return BADGES;
  const lv = levelsFor("en");
  return BADGES.map((b) => {
    if (b.id.startsWith("level-")) {
      const l = lv.find((x) => `level-${x.id}` === b.id)!;
      return { ...b, title: `Graduate: ${l.title}`, desc: `Pass the level ${l.order} test` };
    }
    const tr = BADGES_EN[b.id];
    return tr ? { ...b, ...tr } : b;
  });
}
