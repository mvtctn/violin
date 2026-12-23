import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getLang } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { getSongByIdFromDb, getSongsFromDb } from "@/lib/songs-db";
import { fingeringFor, noteName, parseSeq } from "@/lib/music";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { InteractiveSheet } from "@/components/audio/InteractiveSheet";
import { JsonLd, SITE_NAME, SITE_URL, alternates } from "@/lib/seo";
import { barsLabel } from "@/lib/song-length";
import { songPageTitle } from "@/lib/song-seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const [song, songVi, songEn] = await Promise.all([
    getSongByIdFromDb(slug, lang),
    getSongByIdFromDb(slug, "vi"),
    getSongByIdFromDb(slug, "en"),
  ]);
  if (!song || !songVi || !songEn) return { title: "Not found" };

  const en = lang === "en";
  const title = songPageTitle(song.title, en ? songVi.title : songEn.title, en);
  const shareTitle = en ? `${song.title} – Violin Sheet & Play-Along` : `${song.title} – Sheet Violin & Nghe Mẫu`;
  const url = `/ban-nhac/${song.id}`;

  return {
    title,
    description: en
      ? `${song.title} (${song.composer})${song.excerpt ? ", excerpt" : ""}: free violin sheet with fingerings and bowings. Listen without an account, change the tempo, and sign in to check your pitch.`
      : `${song.title} (${song.composer})${song.excerpt ? ", trích đoạn" : ""}: sheet violin miễn phí có ngón bấm và ký hiệu vĩ. Nghe mẫu không cần đăng nhập, chỉnh tốc độ; đăng nhập để chấm cao độ.`,
    keywords: [
      `${songVi.title} violin sheet`,
      `${songVi.title} bản nhạc violin`,
      `sheet nhạc violin ${songVi.title}`,
      `${songEn.title} violin sheet music`,
      `${song.composer} violin`,
      "học violin miễn phí",
      "bản nhạc violin",
    ],
    alternates: alternates(url),
    openGraph: { type: "website", siteName: SITE_NAME, locale: en ? "en_US" : "vi_VN", url, title: shareTitle, description: song.description },
    twitter: { card: "summary_large_image", title: shareTitle, description: song.description },
  };
}

export default async function SongSeoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lang = await getLang();
  const en = lang === "en";
  const [song, allLocalized, user] = await Promise.all([
    getSongByIdFromDb(slug, lang),
    getSongsFromDb(lang),
    getCurrentUser().catch(() => null),
  ]);
  if (!song) notFound();
  const related = allLocalized.filter((s) => s.id !== song.id && s.difficulty === song.difficulty).slice(0, 6);

  const previewBars = song.measures.slice(0, Math.min(12, song.sourceBars ?? 12)).map((m, idx) => {
    const notes = parseSeq(m.n)
      .filter((e) => e.note)
      .map((e) => {
        const f = fingeringFor(e.note!);
        return `${noteName(e.note!, lang)}(f${f?.finger ?? 0})`;
      });
    return { bar: idx + 1, chord: m.c || "—", notes: notes.join(" · ") || "Rest" };
  });

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: en ? "Home" : "Trang chủ", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: en ? "Violin Sheet Music" : "Kho bản nhạc Violin", item: `${SITE_URL}/ban-nhac` },
        { "@type": "ListItem", position: 3, name: song.title, item: `${SITE_URL}/ban-nhac/${song.id}` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "MusicComposition",
      name: song.title,
      composer: { "@type": "Person", name: song.composer },
      musicalKey: song.measures[0]?.c || undefined,
      isAccessibleForFree: true,
      url: `${SITE_URL}/ban-nhac/${song.id}`,
      inLanguage: lang,
    },
    {
      "@context": "https://schema.org",
      "@type": "LearningResource",
      name: `${song.title} – Violin Sheet & Practice`,
      description: song.description,
      learningResourceType: "Sheet music & interactive play-along",
      isAccessibleForFree: true,
      url: `${SITE_URL}/ban-nhac/${song.id}`,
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
            <span className="chip !border-gold/40 !text-gold">{song.difficulty}</span>
            <span className="chip">{song.bpm} BPM</span>
            <span className="chip">{song.beatsPerBar}/4</span>
            <span className="chip">{barsLabel(song, en)}</span>
            {song.excerpt && <span className="chip !border-teal/40 !text-teal">{en ? "Excerpt" : "Trích đoạn"}</span>}
          </div>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            {song.title} <span className="text-gradient">– Violin Sheet</span>
          </h1>
          <p className="text-sm text-gold">{song.composer}</p>
          <p className="max-w-3xl text-cream/85">{song.description}</p>
        </header>

        <InteractiveSheet songs={[song]} publicMode guest={!user} />

        <section className="card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold">
              {en ? "Measures, Chords & Violin Fingerings (Preview)" : "Chi tiết ô nhịp, hợp âm & thế bấm ngón Violin"}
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

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {previewBars.map((b) => (
              <div key={b.bar} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs">
                <div className="flex items-center justify-between text-muted">
                  <span className="font-semibold text-gold">#{b.bar}</span>
                  <span>{en ? "Chord" : "Hợp âm"}: <b>{b.chord}</b></span>
                </div>
                <div className="mt-1.5 font-mono text-cream/90">{b.notes}</div>
              </div>
            ))}
          </div>
        </section>

        {related.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">
                {en ? "More Violin Sheet Music" : "Bản nhạc Violin cùng trình độ"}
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
