import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getT, urlLang } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { getSongByIdFromDb, getSongsFromDb } from "@/lib/songs-db";
import { fingeringFor, noteName, parseSeq, stringLabel } from "@/lib/music";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { InteractiveSheet } from "@/components/audio/InteractiveSheet";
import { JsonLd, SITE_NAME, SITE_URL, alternates, langPath } from "@/lib/seo";
import { barsLabel } from "@/lib/song-length";
import { composerNames, isTraditional, relatedSongs, songFacts, songPageDescription, songPageTitle } from "@/lib/song-seo";

/** Số ô nhịp hiện sẵn; phần còn lại nằm trong mục mở rộng. */
const PREVIEW_BARS = 12;

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [{ lang }, inUrl] = await Promise.all([getT(), urlLang()]);
  const [song, songVi, songEn] = await Promise.all([
    getSongByIdFromDb(slug, lang),
    getSongByIdFromDb(slug, "vi"),
    getSongByIdFromDb(slug, "en"),
  ]);
  if (!song || !songVi || !songEn) notFound();

  const en = lang === "en";
  const title = songPageTitle(song.title, en ? songVi.title : songEn.title, en);
  const shareTitle = en ? `${song.title} – Violin Sheet & Play-Along` : `${song.title} – Sheet Violin & Nghe Mẫu`;
  const path = `/ban-nhac/${song.id}`;
  const url = langPath(path, inUrl);
  const description = songPageDescription(song, en);

  return {
    title,
    description,
    keywords: [
      `${songVi.title} violin sheet`,
      `${songVi.title} bản nhạc violin`,
      `sheet nhạc violin ${songVi.title}`,
      `cảm âm ${songVi.title}`,
      `${songEn.title} violin sheet music`,
      `${song.composer} violin`,
      "học violin miễn phí",
      "bản nhạc violin",
    ],
    alternates: alternates(path, inUrl),
    openGraph: { type: "website", siteName: SITE_NAME, locale: en ? "en_US" : "vi_VN", url, title: shareTitle, description },
    twitter: { card: "summary_large_image", title: shareTitle, description },
  };
}

export default async function SongSeoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [{ lang, t }, inUrl] = await Promise.all([getT(), urlLang()]);
  const en = lang === "en";
  const [song, songVi, songEn, allLocalized, user] = await Promise.all([
    getSongByIdFromDb(slug, lang),
    getSongByIdFromDb(slug, "vi"),
    getSongByIdFromDb(slug, "en"),
    getSongsFromDb(lang),
    getCurrentUser().catch(() => null),
  ]);
  if (!song || !songVi || !songEn) notFound();
  const related = relatedSongs(allLocalized, song.id);

  const written = song.measures.slice(0, song.sourceBars ?? song.measures.length);
  const facts = songFacts(written, song.beatsPerBar, song.bpm);
  const bars = written.map((m, idx) => {
    const notes = parseSeq(m.n)
      .filter((e) => e.note)
      .map((e) => {
        const f = fingeringFor(e.note!);
        return `${noteName(e.note!, lang)}(f${f?.finger ?? 0})`;
      });
    return { bar: idx + 1, chord: m.c || "—", notes: notes.join(" · ") || (en ? "Rest" : "Lặng") };
  });
  const factRows: [string, string][] = [
    [en ? "Level" : "Trình độ", t(`tier.${song.difficulty}`)],
    [en ? "Time and tempo" : "Nhịp và tốc độ", `${song.beatsPerBar}/4 · ${song.bpm} BPM`],
  ];
  if (facts) {
    const pitch = (n: string) => (en ? n.replace("#", "♯").replace("b", "♭") : `${noteName(n, lang)} (${n.replace("#", "♯").replace("b", "♭")})`);
    factRows.push(
      [en ? "Range" : "Âm vực", `${pitch(facts.low)} – ${pitch(facts.high)}`],
      [en ? "Strings used" : "Dây dùng tới", facts.strings.map((i) => stringLabel(i, lang)).join(" – ")],
      [
        en ? "Left hand" : "Tay trái",
        facts.firstPosition ? (en ? "First position only" : "Chỉ cần thế 1") : en ? "Some notes above first position" : "Có nốt cao hơn thế 1",
      ],
      [en ? "One play-through" : "Một lượt chơi", `${Math.floor(facts.seconds / 60)}:${String(facts.seconds % 60).padStart(2, "0")}`],
    );
  }

  const pageUrl = `${SITE_URL}${langPath(`/ban-nhac/${song.id}`, inUrl)}`;
  const composers = composerNames(songVi.composer);
  const otherTitle = en ? songVi.title : songEn.title;

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: en ? "Home" : "Trang chủ", item: `${SITE_URL}${langPath("/", inUrl)}` },
        { "@type": "ListItem", position: 2, name: en ? "Violin Sheet Music" : "Kho bản nhạc Violin", item: `${SITE_URL}${langPath("/ban-nhac", inUrl)}` },
        { "@type": "ListItem", position: 3, name: song.title, item: pageUrl },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "MusicComposition",
      name: song.title,
      alternateName: otherTitle !== song.title ? otherTitle : undefined,
      // Dân ca, bài tập không có tên nhạc sĩ: khai là thể loại
      composer: composers.length ? composers.map((name) => ({ "@type": "Person", name })) : undefined,
      genre: isTraditional(songVi.composer) ? song.composer : undefined,
      isAccessibleForFree: true,
      url: pageUrl,
    },
    {
      "@context": "https://schema.org",
      "@type": "LearningResource",
      name: `${song.title} – Violin Sheet & Practice`,
      description: song.description,
      learningResourceType: "Sheet music & interactive play-along",
      educationalLevel: t(`tier.${song.difficulty}`),
      image: `${SITE_URL}/ban-nhac/${song.id}/opengraph-image`,
      isAccessibleForFree: true,
      url: pageUrl,
      inLanguage: lang,
    },
  ];

  return (
    <>
      {schemas.map((s, i) => (
        <JsonLd key={i} data={s} />
      ))}
      <PublicHeader />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-8">
        <nav aria-label="Breadcrumb" className="text-xs text-muted">
          <Link href="/" className="hover:text-gold">{en ? "Home" : "Trang chủ"}</Link>
          <span className="mx-2">/</span>
          <Link href="/ban-nhac" className="hover:text-gold">{en ? "Violin Sheet Music" : "Kho bản nhạc Violin"}</Link>
          <span className="mx-2">/</span>
          <span className="text-cream">{song.title}</span>
        </nav>

        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="chip !border-gold/40 !text-gold">{t(`tier.${song.difficulty}`)}</span>
            <span className="chip">{song.bpm} BPM</span>
            <span className="chip">{song.beatsPerBar}/4</span>
            <span className="chip">{barsLabel(song, en)}</span>
            {song.excerpt && <span className="chip !border-teal/40 !text-teal">{en ? "Excerpt" : "Trích đoạn"}</span>}
          </div>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            {song.title} <span className="text-gradient">– {en ? "Violin Sheet Music" : "Sheet Violin"}</span>
          </h1>
          <p className="text-sm text-gold">{song.composer}</p>
          <p className="max-w-3xl text-cream/85">{song.description}</p>
        </header>

        <InteractiveSheet songs={[song]} publicMode guest={!user} />

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">
            {en ? `About ${song.title}` : `Thông tin bài ${song.title}`}
          </h2>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {factRows.map(([label, value]) => (
              <div key={label} className="card p-4">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="mt-1 font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold">
              {en ? `${song.title}: Note Names, Chords & Fingerings` : `Cảm âm ${song.title}, hợp âm và ngón bấm`}
            </h2>
            <div className="flex flex-wrap gap-2">
              <Link href={`${user ? "/ensemble" : "/nghe-nhac"}?song=${song.id}`} className="btn btn-gold !py-2 text-xs">
                {user ? (en ? "Play 4-Part Ensemble →" : "Mở Phòng Hòa tấu 4 bè →") : en ? "Listen with all 4 parts →" : "Nghe đủ 4 bè →"}
              </Link>
              {!user && (
                <Link href={`/login?next=${encodeURIComponent(`/ban-nhac/${song.id}`)}`} className="btn btn-ghost !py-2 text-xs">
                  {en ? "Sign in to play along" : "Đăng nhập để chơi cùng"}
                </Link>
              )}
            </div>
          </div>

          <p className="text-xs text-muted">
            {en ? "f is the left-hand finger; f0 is an open string." : "f là ngón tay trái; f0 là dây buông."}
          </p>
          <BarGrid bars={bars.slice(0, PREVIEW_BARS)} en={en} />
          {bars.length > PREVIEW_BARS && (
            <details>
              <summary className="flex min-h-10 cursor-pointer items-center text-sm text-gold hover:underline">
                {en ? `Show all ${bars.length} bars` : `Xem đủ ${bars.length} ô nhịp`}
              </summary>
              <div className="mt-2">
                <BarGrid bars={bars.slice(PREVIEW_BARS)} en={en} />
              </div>
            </details>
          )}
        </section>

        {related.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">
                {en ? "More Violin Sheet Music" : "Bản nhạc Violin liên quan"}
              </h2>
              <Link href="/ban-nhac" className="inline-flex min-h-10 shrink-0 items-center text-xs text-gold hover:underline">
                {en ? "View all pieces →" : "Xem tất cả bản nhạc →"}
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <Link key={r.id} href={`/ban-nhac/${r.id}`} className="card p-4 transition hover:border-gold/50">
                  <div className="font-display font-bold hover:text-gold">{r.title}</div>
                  <div className="mt-0.5 text-xs text-muted">{r.composer} · {r.bpm} BPM</div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <PublicFooter />
    </>
  );
}

function BarGrid({ bars, en }: { bars: { bar: number; chord: string; notes: string }[]; en: boolean }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {bars.map((b) => (
        <div key={b.bar} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs">
          <div className="flex items-center justify-between text-muted">
            <span className="font-semibold text-gold">#{b.bar}</span>
            <span>{en ? "Chord" : "Hợp âm"}: <b>{b.chord}</b></span>
          </div>
          <div className="mt-1.5 font-mono text-cream/90">{b.notes}</div>
        </div>
      ))}
    </div>
  );
}
