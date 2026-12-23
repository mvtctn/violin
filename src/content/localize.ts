/** Trả nội dung giáo trình / bài nhạc / huy hiệu theo ngôn ngữ (EN ghép lên dữ liệu VI gốc, giữ nguyên cấu trúc & đáp án). */
import type { Lang } from "@/i18n/dict";
import { BADGES, LEVELS, RANKS, type Exercise, type Lesson, type Level, type Step } from "./curriculum";
import { SONGS, type Song } from "./songs";
import { BADGES_EN, LESSONS_EN, LEVELS_EN, RANKS_EN } from "./en";
import { REPERTOIRE_EN } from "./repertoire/en";

function lessonEN(l: Lesson): Lesson {
  const tr = LESSONS_EN[l.id];
  if (!tr) return l;
  // Bước hoạt hình không có trong bản dịch nên không tính vào thứ tự
  let i = 0;
  const steps = l.steps.map((s) => {
    if (s.kind === "anim") return s;
    const e = tr.steps[i++];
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

const COMPOSER_EN: [string, string][] = [
  ["Dân ca Pháp", "French folk song"], ["Dân ca Mỹ", "American folk song"], ["Dân ca Anh", "English folk song"],
  ["Dân ca Đức", "German folk song"], ["Dân ca Scotland", "Scottish folk song"], ["Dân ca Ireland", "Irish folk song"],
  ["Dân ca Nhật Bản", "Japanese folk song"], ["Dân ca Appalachian", "Appalachian folk song"],
  ["Dân ca Phục hưng Anh", "English Renaissance song"], ["Dân ca Quan họ Bắc Ninh", "Quan Họ folk song, Bắc Ninh"],
  ["Dân ca Nam Bộ", "Southern Vietnamese folk song"], ["Dân ca Bắc Bộ", "Northern Vietnamese folk song"],
  ["Dân ca Đồng bằng Bắc Bộ", "Red River Delta folk song"], ["Dân ca Trung Bộ", "Central Vietnamese folk song"],
  ["Dân ca Miền Trung", "Central Vietnamese folk song"],
  ["Dân ca Pháp – Canada", "French-Canadian folk song"], ["Dân ca Áo – Đức", "Austrian–German folk song"], ["Dân ca Bắc Mỹ", "North American folk song"],
  ["Dân ca Ý", "Italian folk song"], ["Dân ca Nga", "Russian folk song"], ["Dân ca Hàn Quốc", "Korean folk song"], ["Dân ca Trung Quốc", "Chinese folk song"],
  ["Dân ca Mexico", "Mexican folk song"], ["Dân ca Úc", "Australian folk song"], ["Dân ca Do Thái", "Jewish folk song"],
  ["Dân ca Anh – Ireland", "English–Irish folk song"], ["Dân ca Scotland – Mỹ", "Scottish–American folk song"],
  ["Dân ca Giáng sinh (thế kỷ 13)", "Traditional carol (13th century)"], ["Dân ca Giáng sinh Pháp", "French carol"],
  ["Dân ca Giáng sinh Anh", "English carol"], ["Dân ca Giáng sinh Đức", "German carol"],
  ["theo dân ca Ukraina", "after a Ukrainian folk song"], ["theo Handel", "after Handel"], ["Thánh ca – ", "Hymn – "], ["Dân ca Việt Nam", "Vietnamese folk song"], ["Dân ca ", "Folk song, "],
  ["Cổ nhạc Huế (Công cộng)", "Traditional Huế music (public domain)"], ["Ca Huế cổ truyền", "Traditional ca Huế"],
  ["Tài tử cổ truyền", "Traditional đờn ca tài tử"], ["Âm hưởng Tây Nguyên", "In the style of the Central Highlands"],
  ["Bài tập gam", "Scale study"], ["Bài tập nhịp 3/4", "3/4 time study"], ["Bài tập chuyển dây", "String-crossing study"],
  ["Bài tập Violit", "Violit study"], ["Thánh ca cổ điển", "Traditional hymn"], ["Giao hưởng số", "Symphony No."],
  ["Sổ tay Anna Magdalena", "Notebook for Anna Magdalena"], ["Rút gọn", "Abridged"], ["Lễ hội Muông thú", "Carnival of the Animals"],
];
const byLength = [...COMPOSER_EN].sort((a, b) => b[0].length - a[0].length);

/** Tên nguồn bài: tên riêng giữ nguyên, phần mô tả tiếng Việt được dịch. */
export function composerFor(composer: string, lang: Lang): string {
  return lang === "vi" ? composer : byLength.reduce((s, [vi, en]) => s.replace(vi, en), composer);
}

export function songFor(s: Song, lang: Lang): Song {
  if (lang === "vi") return s;
  const tr = REPERTOIRE_EN[s.id];
  return Object.assign({ ...s, composer: composerFor(s.composer, lang) }, tr);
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
