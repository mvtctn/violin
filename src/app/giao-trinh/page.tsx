import Link from "next/link";
import type { Metadata } from "next";
import { LEVELS } from "@/content/curriculum";
import { levelsFor } from "@/content/localize";
import { getSongsFromDb } from "@/lib/songs-db";
import { getLang, urlLang } from "@/i18n/server";
import { makeT } from "@/i18n/dict";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { IconTile } from "@/components/art/Icons";
import { JsonLd, SITE_URL, alternates, courseJsonLd } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const en = lang === "en";
  return {
    title: en ? `${LEVELS.length}-Level Violin Curriculum for Beginners` : `Giáo trình học Violin ${LEVELS.length} cấp độ cho người mới`,
    description: en
      ? "Complete violin syllabus: anatomy, posture, bow hold, tuning, bowing, first position, reading notes, D/A/G major scales, vibrato and ensemble with piano & cello."
      : "Giáo trình violin chi tiết: cấu tạo đàn, tư thế, cầm vĩ, lên dây, kéo vĩ, thế bấm thứ nhất, đọc nốt, gam Rê–La–Sol trưởng, vibrato và hòa tấu với piano, cello.",
    alternates: alternates("/giao-trinh", await urlLang()),
  };
}

export default async function Syllabus() {
  const lang = await getLang();
  const en = lang === "en";
  const t = makeT(lang);
  const levels = levelsFor(lang);
  const songs = await getSongsFromDb(lang);

  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: en ? "Violin lessons" : "Các bài học violin",
    itemListElement: levels.flatMap((l) => l.lessons).map((ls, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: ls.title,
      description: ls.summary,
      url: `${SITE_URL}/giao-trinh#${ls.id}`,
    })),
  };

  return (
    <>
      <JsonLd data={[courseJsonLd(lang), list]} />
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
        <nav aria-label="breadcrumb" className="text-sm text-muted">
          <Link href="/">{en ? "Home" : "Trang chủ"}</Link> › {en ? "Curriculum" : "Giáo trình"}
        </nav>
        <h1 className="mt-4 font-display text-5xl font-bold">
          {en ? (
            <>
              <span className="text-gradient">Violin</span> curriculum for beginners
            </>
          ) : (
            <>
              Giáo trình <span className="text-gradient">Violin</span> cho người mới
            </>
          )}
        </h1>
        <p className="mt-4 text-lg text-cream/80">
          {en
            ? `A ${levels.length}-level path from meeting the instrument to playing in an ensemble with piano and cello. Each lesson pairs illustrated theory and audio demos with a hands-on exercise (quiz, microphone pitch, ear training, rhythm, play-along or recording).`
            : `Lộ trình gồm ${levels.length} cấp độ, đi từ làm quen cây đàn tới hòa tấu cùng piano và cello. Mỗi bài có phần lý thuyết minh họa, nghe mẫu và một bài tập thực hành (trắc nghiệm, nhận cao độ bằng micro, nghe – đoán nốt, giữ nhịp, hòa tấu hoặc ghi âm).`}
        </p>
        <div className="btn-row mt-6 flex flex-wrap gap-3">
          <Link href="/hoc-thu" className="btn btn-gold">
            {en ? "Try Lesson 1 free (no sign-in) →" : "Học thử Bài 1 ngay (không cần đăng nhập) →"}
          </Link>
          <Link href="/len-day-violin" className="btn btn-ghost">
            {en ? "Free Violin Tuner" : "Mở Tuner lên dây"}
          </Link>
        </div>
        {levels.map((l) => (
          <section key={l.id} className="mt-12" aria-labelledby={l.id}>
            <h2 id={l.id} className="font-display text-3xl">
              <span style={{ color: `color-mix(in srgb, ${l.color} 55%, var(--color-cream))` }}>{en ? `Level ${l.order}` : `Cấp ${l.order}`}</span> – {l.title} <span className="text-base text-muted">({l.tier})</span>
            </h2>
            <p className="mt-2 text-muted">{l.description}</p>
            <ol className="mt-4 space-y-4">
              {l.lessons.map((ls, i) => (
                <li key={ls.id} id={ls.id} className="card p-5">
                  <div className="flex items-center gap-3">
                    <IconTile emoji={ls.icon} color={l.color} size="sm" />
                    <div>
                      <h3 className="text-lg font-semibold">
                        {en ? `Lesson ${i + 1}` : `Bài ${i + 1}`}: {ls.title}
                      </h3>
                      <p className="text-sm text-muted">
                        {ls.summary} · {t("l.minutes", { n: ls.minutes })}
                      </p>
                    </div>
                  </div>
                  {ls.steps
                    .filter((s) => s.kind === "text")
                    .map((s, k) =>
                      s.kind === "text" ? (
                        <div key={k} className="mt-3">
                          <h4 className="font-semibold text-gold">{s.title}</h4>
                          {s.body.map((p, j) => (
                            <p key={j} className="mt-1 text-cream/85">
                              {p}
                            </p>
                          ))}
                        </div>
                      ) : null,
                    )}
                  {ls.steps
                    .filter((s) => s.kind === "tip")
                    .map((s, k) => (s.kind === "tip" ? <p key={k} className="mt-3 text-sm text-teal">💡 {s.text}</p> : null))}
                </li>
              ))}
            </ol>
          </section>
        ))}
        <section className="mt-12">
          <h2 className="font-display text-3xl">{en ? "Ensemble repertoire" : "Bài nhạc hòa tấu"}</h2>
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-2">{en ? "Piece" : "Bài"}</th>
                <th>{en ? "Composer / source" : "Tác giả / nguồn"}</th>
                <th>{en ? "Difficulty" : "Trình độ"}</th>
              </tr>
            </thead>
            <tbody>
              {songs.map((s) => (
                <tr key={s.id} className="border-t border-white/5">
                  <td className="py-2 font-semibold">{s.title}</td>
                  <td className="text-muted">{s.composer}</td>
                  <td>{t(`tier.${s.difficulty}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <div className="mt-12 text-center">
          <Link href="/login" className="btn btn-gold !px-8 !py-4">
            {en ? "Start learning for free" : "Bắt đầu học miễn phí"}
          </Link>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
