import Link from "next/link";
import type { Metadata } from "next";
import { getLang, urlLang } from "@/i18n/server";
import { getSongsFromDb } from "@/lib/songs-db";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { JsonLd, SITE_URL, alternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [lang, songs] = await Promise.all([getLang(), getSongsFromDb()]);
  const en = lang === "en";
  const count = songs.length;
  return {
    title: en
      ? `Violin Sheet Music Library (${count}+ Free Pieces & Play-Along)`
      : `Kho Bản Nhạc & Sheet Violin Miễn Phí (${count}+ Tác Phẩm)`,
    description: en
      ? `Browse ${count}+ public-domain violin sheet music pieces from Vietnam and the world (beginner to advanced) with real-sample play-along, fingerings, and MusicXML export.`
      : `Tổng hợp ${count}+ bản nhạc & sheet violin miễn phí của Việt Nam và thế giới từ cơ bản đến nâng cao kèm nghe mẫu hòa tấu, ngón bấm và tải MusicXML.`,
    keywords: [
      "sheet nhạc violin",
      "bản nhạc violin",
      "tập violin miễn phí",
      "violin sheet music",
      "violin play along",
      "musicxml violin",
    ],
    alternates: alternates("/ban-nhac", await urlLang()),
  };
}

const GROUPS = [
  { key: "Cơ bản", vi: "Cơ bản (Dây buông & Ngón 1–2)", en: "Foundations (Open Strings & Fingers 1–2)" },
  { key: "Sơ cấp", vi: "Sơ cấp (Dân gian & Nhập môn)", en: "Beginner (Folk & Classics)" },
  { key: "Trung cấp", vi: "Trung cấp (Hòa tấu & Etude)", en: "Intermediate (Ensemble & Etudes)" },
  { key: "Nâng cao", vi: "Nâng cao (Cổ điển & Độc tấu)", en: "Advanced (Concert & Solo)" },
] as const;

export default async function PublicRepertoirePage() {
  const lang = await getLang();
  const en = lang === "en";
  const songs = await getSongsFromDb(lang);

  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: en ? "Violin Sheet Music Library" : "Kho Bản Nhạc & Sheet Violin",
    url: `${SITE_URL}/ban-nhac`,
    inLanguage: lang,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: songs.length,
      itemListElement: songs.map((s, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: `${s.title} – ${s.composer}`,
        url: `${SITE_URL}/ban-nhac/${s.id}`,
      })),
    },
  };

  return (
    <>
      <JsonLd data={schema} />
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
        <nav aria-label="Breadcrumb" className="mb-4 text-xs text-muted">
          <Link href="/" className="hover:text-gold">{en ? "Home" : "Trang chủ"}</Link>
          <span className="mx-2">/</span>
          <span className="text-cream">{en ? "Violin Sheet Music" : "Kho bản nhạc Violin"}</span>
        </nav>

        <h1 className="font-display text-4xl font-bold sm:text-5xl">
          {en ? (
            <>Violin <span className="text-gradient">Sheet Music</span> Library</>
          ) : (
            <>Kho Bản Nhạc &amp; <span className="text-gradient">Sheet Violin</span></>
          )}
        </h1>
        <p className="mt-3 max-w-3xl text-cream/80">
          {en
            ? `Explore ${songs.length}+ public-domain violin pieces. Every piece has its own interactive sheet page with bowings, fingerings, tempo control, and audio you can play without an account. Sign in free for mic pitch tracking and MusicXML download. Pieces marked “Excerpt” contain a short passage of the work, looped for practice.`
            : `Khám phá ${songs.length}+ bản nhạc violin miễn phí bản quyền. Mỗi bài đều có trang sheet riêng với nghe mẫu 4 bè không cần đăng nhập, ký hiệu kéo vĩ, ngón bấm thế 1 và chỉnh tempo. Đăng nhập miễn phí để chấm cao độ bằng micro và tải MusicXML. Bài ghi “Trích đoạn” gồm một đoạn ngắn của tác phẩm, lặp lại để luyện tập.`}
        </p>
        <Link href="/nghe-nhac" className="btn btn-gold mt-5">
          {en ? `Listen to all ${songs.length} pieces` : `Nghe toàn bộ ${songs.length} bài`} →
        </Link>

        <div className="mt-10 space-y-10">
          {GROUPS.map((g) => {
            const list = songs.filter((s) => s.difficulty === g.key);
            if (list.length === 0) return null;
            return (
              <section key={g.key} className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-white/10 pb-2">
                  <h2 className="font-display text-2xl font-bold text-gold">{en ? g.en : g.vi}</h2>
                  <span className="text-xs text-muted">{list.length} {en ? "pieces" : "bản nhạc"}</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((s) => (
                    <Link
                      key={s.id}
                      href={`/ban-nhac/${s.id}`}
                      className="card group flex flex-col justify-between p-4 transition hover:border-gold/50"
                    >
                      <div>
                        <div className="font-display text-lg font-bold group-hover:text-gold">{s.title}</div>
                        <div className="mt-0.5 text-xs text-muted">{s.composer}</div>
                        <p className="mt-2 line-clamp-2 text-xs text-cream/75">{s.description}</p>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/5 pt-2.5 text-[11px] text-muted">
                        <span className="chip !px-2 !py-0.5">{s.bpm} BPM</span>
                        <span className="chip !px-2 !py-0.5">{s.beatsPerBar}/4</span>
                        {s.excerpt && <span className="chip !border-teal/40 !px-2 !py-0.5 !text-teal">{en ? "Excerpt" : "Trích đoạn"}</span>}
                        <span className="ml-auto text-gold">{en ? "View sheet →" : "Xem sheet →"}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
