import Link from "next/link";
import { sql } from "@/lib/db";
import { getSongsFromDb } from "@/lib/songs-db";
import { stringLabel } from "@/lib/music";
import { parseSkill, songForSkill } from "@/lib/skills";
import type { Lang, TFn } from "@/i18n/dict";
import { Icon } from "@/components/art/Icons";

/** Các điểm yếu đến hạn ôn, lấy từ những lượt chơi có chấm bằng micro. Không có gì đến hạn thì không hiện. */
export async function SkillReview({ userId, today, lang, t }: { userId: string; today: string; lang: Lang; t: TFn }) {
  const rows = await sql()<{ skill_key: string; accuracy: number }[]>`
    SELECT skill_key, accuracy FROM skill_stats
    WHERE user_id = ${userId} AND accuracy < 80 AND next_review_date <= ${today}::date
    ORDER BY accuracy ASC, next_review_date ASC LIMIT 12`;
  if (!rows.length) return null;
  const songs = await getSongsFromDb(lang);
  const items = rows
    .flatMap((r) => {
      const k = parseSkill(r.skill_key);
      if (!k) return [];
      const score = Math.round(r.accuracy);
      if (k.kind === "rhythm") return [{ key: r.skill_key, score, title: t("sk.rhythm"), sub: t("sk.metronome"), href: "/metronome" }];
      if (k.kind === "bar") {
        const song = songs.find((s) => s.id === k.song);
        if (!song || k.to >= song.measures.length) return [];
        const bars = k.from === k.to ? t("rr.bar", { a: k.from + 1 }) : t("rr.bars", { a: k.from + 1, b: k.to + 1 });
        return [{ key: r.skill_key, score, title: `${bars} · ${song.title}`, sub: song.composer, href: `/ensemble?song=${song.id}&bars=${k.from + 1}-${k.to + 1}` }];
      }
      const s = stringLabel(k.string, lang);
      if (k.finger === 0) return [{ key: r.skill_key, score, title: t("sk.open", { s }), sub: t("nav.tuner"), href: "/tuner" }];
      const song = songForSkill(songs, r.skill_key);
      return song ? [{ key: r.skill_key, score, title: t(k.low ? "sk.fingerLow" : "sk.finger", { f: k.finger, s }), sub: t("sk.practise", { t: song.title }), href: `/ensemble?song=${song.id}` }] : [];
    })
    .slice(0, 4);
  if (!items.length) return null;
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold">{t("sk.title")}</h2>
      <p className="mt-1 text-sm text-muted">{t("sk.intro")}</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {items.map((x) => (
          <li key={x.key} className="min-w-0">
            <Link href={x.href} className="flex min-h-14 items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 transition hover:border-gold/40">
              <Icon name="mic" className="h-5 w-5 shrink-0 text-gold" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{x.title}</span>
                <span className="block truncate text-sm text-muted">{x.sub}</span>
              </span>
              <span className="chip shrink-0 tabular-nums">{x.score}%</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
