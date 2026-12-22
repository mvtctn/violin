import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getLang } from "@/i18n/server";
import { SONGS, songById } from "@/content/songs";
import { songFor, songsFor } from "@/content/localize";
import { fingeringFor, noteName, parseSeq } from "@/lib/music";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { InteractiveSheet } from "@/components/audio/InteractiveSheet";
import { JsonLd, SITE_URL, alternates } from "@/lib/seo";

export function generateStaticParams() {
  return SONGS.map((s) => ({ slug: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const raw = songById(slug);
  if (!raw) return { title: "Not found" };

  const lang = await getLang();
  const en = lang === "en";
  const song = songFor(raw, lang);
  const songVi = songFor(raw, "vi");
  const songEn = songFor(raw, "en");
  const altTitle = songVi.title !== songEn.title ? ` (${en ? songVi.title : songEn.title})` : "";

  return {
    title: en
      ? `${song.title}${altTitle} – Violin Sheet Music, Fingerings & Audio`
      : `${song.title}${altTitle} – Sheet & Bản Nhạc Violin (Nghe mẫu & Tập miễn phí)`,
    description: en
      ? `Play ${song.title} by ${song.composer} on violin (${song.bpm} BPM, ${song.beatsPerBar}/4). Free interactive violin sheet, fingerings, tempo control, mic pitch check, and MusicXML export.`
      : `Tập bản nhạc ${song.title} (${song.composer}) cho đàn violin: xem sheet nốt, thế bấm ngón, ký hiệu kéo vĩ, nghe mẫu hòa tấu ${song.bpm} BPM, kiểm tra cao độ qua mic và tải MusicXML miễn phí.`,
    keywords: [
      `${songVi.title} violin sheet`,
      `${songVi.title} bản nhạc violin`,
      `sheet nhạc violin ${songVi.title}`,
      `${songEn.title} violin sheet music`,
      `${song.composer} violin`,
      "học violin miễn phí",
      "bản nhạc violin",
    ],
    alternates: alternates(`/ban-nhac/${raw.id}`),
    openGraph: {
      title: `${song.title} – Violin Sheet & Play-Along`,
      description: song.description,
    },
  };
}

export default async function SongSeoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const raw = songById(slug);
  if (!raw) notFound();

  const lang = await getLang();
  const en = lang === "en";
  const song = songFor(raw, lang);
  const allLocalized = songsFor(lang);
  const related = allLocalized.filter((s) => s.id !== song.id && s.difficulty === song.difficulty).slice(0, 6);

  const previewBars = song.measures.slice(0, 12).map((m, idx) => {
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
            <span className="chip">{song.measures.length} {en ? "bars" : "ô nhịp"}</span>
          </div>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            {song.title} <span className="text-gradient">– Violin Sheet</span>
          </h1>
          <p className="text-sm text-gold">{song.composer}</p>
          <p className="max-w-3xl text-cream/85">{song.description}</p>
        </header>

        <InteractiveSheet songs={[song]} publicMode />

        <section className="card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold">
              {en ? "Measures, Chords & Violin Fingerings (Preview)" : "Chi tiết ô nhịp, hợp âm & thế bấm ngón Violin"}
            </h2>
            <div className="flex flex-wrap gap-2">
              <Link href={`/ensemble?song=${song.id}`} className="btn btn-gold !py-2 text-xs">
                {en ? "Play 4-Part Ensemble →" : "Mở Phòng Hòa tấu 4 bè →"}
              </Link>
              <Link href="/login" className="btn btn-ghost !py-2 text-xs">
                {en ? "Save Progress Free" : "Đăng nhập lưu tiến độ"}
              </Link>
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
              <Link href="/ban-nhac" className="text-xs text-gold hover:underline">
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
