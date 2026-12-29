import { sql } from "@/lib/db";
import { getSongsFromDb } from "@/lib/songs-db";
import { SkillReviewView } from "./pages/SkillReviewView";
import type { Lang, TFn } from "@/i18n/dict";

export const dueSkills = (userId: string, today: string) => sql()<{ skill_key: string; accuracy: number }[]>`
  SELECT skill_key, accuracy FROM skill_stats
  WHERE user_id = ${userId} AND accuracy < 80 AND next_review_date <= ${today}::date
  ORDER BY accuracy ASC, next_review_date ASC LIMIT 12`;

/** Các điểm yếu đến hạn ôn, lấy từ những lượt chơi có chấm bằng micro. Không có gì đến hạn thì không hiện. */
export async function SkillReview({ userId, today, lang, t }: { userId: string; today: string; lang: Lang; t: TFn }) {
  const rows = await dueSkills(userId, today);
  if (!rows.length) return null;
  const songs = await getSongsFromDb(lang);
  return <SkillReviewView rows={rows} songs={songs} lang={lang} t={t} />;
}
