import Link from "next/link";
import { getLang } from "@/i18n/server";
import { LEVELS, ALL_LESSONS } from "@/content/curriculum";
import { levelsFor } from "@/content/localize";
import { getSongsFromDb } from "@/lib/songs-db";
import { JsonLd, alternates, courseJsonLd, faqFor, faqJsonLd, orgJsonLd, siteDesc, softwareAppJsonLd, websiteJsonLd } from "@/lib/seo";
import { getSetting } from "@/lib/flags";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { ViolinSvg } from "@/components/ViolinArt";
import { HeroListenBtn } from "@/components/home/HeroListenBtn";
import { OpenStringsDemo } from "@/components/home/OpenStringsDemo";
import { RepertoireCarousel, type SongCardItem } from "@/components/home/RepertoireCarousel";
import { VioletLanding } from "@/components/home/VioletLanding";
import {
  AiTeacherShowcase,
  CurriculumTimeline,
  FaqSection,
  FeatureBento,
  FinalCta,
  HowItWorks,
  TeachersSection,
} from "@/components/home/HomeSections";

export async function generateMetadata() {
  const lang = await getLang();
  return {
    title: {
      absolute:
        lang === "en"
          ? "Violit – Learn Violin Online Free from Scratch (VI/EN)"
          : "Violit – Học Violin Online Miễn Phí Từ Con Số 0",
    },
    description: siteDesc(lang),
    alternates: alternates("/"),
  };
}

export default async function HomePage() {
  const [lang, uiStyle] = await Promise.all([
    getLang(),
    getSetting<{ preset?: string }>("ui_style", { preset: "classic" }),
  ]);
  const en = lang === "en";
  const levels = levelsFor(lang);
  const songs = await getSongsFromDb(lang);
  const faqs = faqFor(lang);

  if (uiStyle?.preset === "violet") {
    return (
      <div className="flex min-h-screen flex-col">
        <JsonLd data={orgJsonLd(lang)} />
        <JsonLd data={websiteJsonLd(lang)} />
        <JsonLd data={softwareAppJsonLd(lang)} />
        <JsonLd data={courseJsonLd(lang)} />
        <JsonLd data={faqJsonLd(lang)} />

        <PublicHeader variant="violet" />
        <main className="flex-1">
          <VioletLanding
            en={en}
            songsCount={songs.length}
            lessonsCount={ALL_LESSONS.length}
            levelsCount={LEVELS.length}
            faqs={faqs}
          />
        </main>
        <PublicFooter />
      </div>
    );
  }

  const carouselItems: SongCardItem[] = songs.slice(0, 14).map((s) => ({
    id: s.id,
    title: s.title,
    composer: s.composer,
    difficulty: s.difficulty,
    bpm: s.bpm,
    previewSeq: s.measures.slice(0, 4).map((m) => m.n).join(" "),
  }));

  const stats = [
    { v: `${LEVELS.length}`, l: en ? "Levels" : "Cấp độ" },
    { v: `${ALL_LESSONS.length}`, l: en ? "Lessons" : "Bài học" },
    { v: `${songs.length}+`, l: en ? "Public-domain pieces" : "Bản nhạc miễn phí" },
    { v: "4", l: en ? "Ensemble instruments" : "Nhạc cụ hòa tấu" },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <JsonLd data={orgJsonLd(lang)} />
      <JsonLd data={websiteJsonLd(lang)} />
      <JsonLd data={softwareAppJsonLd(lang)} />
      <JsonLd data={courseJsonLd(lang)} />
      <JsonLd data={faqJsonLd(lang)} />

      <PublicHeader />

      <main className="flex-1">
        {/* 2.1 Hero */}
        <section className="woodgrain-bg relative overflow-hidden border-b border-white/5">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-8 lg:grid-cols-12 lg:py-20">
            <div className="space-y-6 lg:col-span-7">
              <span className="chip text-gold">
                {en ? "Bilingual VI/EN · Self-hosted real samples" : "Song ngữ Việt – Anh · Âm thanh mẫu thu thật"}
              </span>
              <h1 className="font-display text-[clamp(2.4rem,5.4vw,4.4rem)] leading-[1.08] font-bold">
                {en ? (
                  <>
                    Learn Violin <span className="text-gradient">from zero</span>, guided every note
                  </>
                ) : (
                  <>
                    Học violin <span className="text-gradient">từ con số 0</span>, chuẩn xác từng nốt
                  </>
                )}
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-cream/80 sm:text-lg">
                {en
                  ? "Interactive 8-level path with real-sample ensemble accompaniment, AudioWorklet YIN tuner, Just Intonation drone, MediaPipe posture guide, and teacher-student classes."
                  : "Lộ trình 8 cấp độ kết hợp hòa tấu mẫu thật, Tuner AudioWorklet YIN, âm nền Drone luyện cao độ, huấn luyện tư thế cục bộ và lớp học giáo viên."}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/hoc-thu" className="btn btn-gold">
                  {en ? "Try Lesson 1 free" : "Học thử Bài 1 ngay"}
                </Link>
                <Link href="/login" className="btn btn-ghost">
                  {en ? "Sign in / Sign up" : "Đăng ký miễn phí"}
                </Link>
                <HeroListenBtn
                  labelPlay={en ? "Listen to violin sample (8s)" : "Nghe thử âm thanh (8s)"}
                  labelStop={en ? "Stop sample" : "Dừng nghe"}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-white/10 pt-6 sm:grid-cols-4">
                {stats.map((st) => (
                  <div key={st.l}>
                    <div className="font-display text-3xl font-bold text-gold">{st.v}</div>
                    <div className="text-xs text-muted">{st.l}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative flex justify-center lg:col-span-5">
              <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_45%,rgba(226,180,91,0.22),transparent_65%)]" />
              <ViolinSvg className="relative h-[360px] w-auto drop-shadow-[0_24px_48px_rgba(0,0,0,0.65)] sm:h-[440px]" />
            </div>
          </div>
        </section>

        {/* 2.2 How it works */}
        <HowItWorks en={en} />

        {/* 2.4 Interactive 4-string soundboard demo */}
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
          <OpenStringsDemo en={en} />
        </section>

        {/* 2.3 Features bento in 4 groups */}
        <FeatureBento en={en} />

        {/* 2.5 AI Teacher & local audio analysis */}
        <AiTeacherShowcase en={en} />

        {/* 2.6 8-level curriculum */}
        <CurriculumTimeline levels={levels} en={en} />

        {/* 2.7 Public-domain repertoire carousel */}
        <section id="repertoire" className="mx-auto max-w-6xl space-y-6 px-4 py-16 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold sm:text-4xl">
                {en ? "Public-Domain Repertoire" : "Kho bài nhạc phạm vi công cộng"}
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                {en
                  ? `${songs.length} folk, classical, and étude pieces — tap Preview to load audio lazily.`
                  : `${songs.length} bài dân ca, cổ điển và étude kinh điển (Wohlfahrt, Kayser, Hřímalý, Ševčík, Kreutzer) — âm thanh chỉ tải khi bấm nghe thử.`}
              </p>
            </div>
            <Link href="/ensemble" className="btn btn-ghost !py-2 text-sm">
              {en ? "Open Ensemble" : "Mở phòng Hòa tấu"} →
            </Link>
          </div>
          <RepertoireCarousel items={carouselItems} en={en} />
        </section>

        {/* 2.8 Teachers */}
        <TeachersSection en={en} />

        {/* 2.9 FAQ */}
        <FaqSection faqs={faqs} en={en} />

        {/* 2.11 Final CTA */}
        <FinalCta en={en} />
      </main>

      <PublicFooter />
    </div>
  );
}
