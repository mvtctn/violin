import Link from "next/link";
import { getLang, urlLang } from "@/i18n/server";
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
import { Benefits, CurriculumTimeline, FaqSection, FinalCta, TeachersSection } from "@/components/home/HomeSections";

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
    alternates: alternates("/", await urlLang()),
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

  const carouselItems: SongCardItem[] = songs.slice(0, 14).map((s) => ({
    id: s.id,
    title: s.title,
    composer: s.composer,
    difficulty: s.difficulty,
    bpm: s.bpm,
    previewSeq: s.measures.slice(0, 4).map((m) => m.n).join(" "),
  }));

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
            levels={levels}
            songs={carouselItems}
            faqs={faqs}
          />
        </main>
        <PublicFooter />
      </div>
    );
  }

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
        <section className="woodgrain-bg relative overflow-hidden border-b border-white/5">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-8 lg:grid-cols-12 lg:py-20">
            <div className="space-y-6 lg:col-span-7">
              <span className="chip text-gold">
                {en ? "Free · In English and Vietnamese" : "Miễn phí · Tiếng Việt và tiếng Anh"}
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
                  ? "Play into your microphone and see right away if a note is high or low. Follow 8 levels of short lessons and practise along with piano, viola, and cello."
                  : "Kéo đàn trước micro và biết ngay nốt cao hay thấp. Học từng bài ngắn qua 8 cấp độ, tập cùng tiếng đệm piano, viola và cello."}
              </p>
              <div className="btn-row flex flex-wrap gap-3">
                <Link href="/hoc-thu" className="btn btn-gold">
                  {en ? "Play your A string" : "Kéo thử dây La"}
                </Link>
                <HeroListenBtn
                  labelPlay={en ? "Hear a violin sample" : "Nghe tiếng đàn mẫu"}
                  labelStop={en ? "Stop" : "Dừng nghe"}
                />
              </div>

              <div className="grid grid-cols-4 gap-3 border-t border-white/10 pt-6">
                {stats.map((st) => (
                  <div key={st.l}>
                    <div className="font-display text-3xl font-bold text-gold">{st.v}</div>
                    <div className="text-sm text-muted">{st.l}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative hidden justify-center lg:col-span-5 lg:flex">
              <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_45%,rgba(226,180,91,0.22),transparent_65%)]" />
              <ViolinSvg className="relative h-[360px] w-auto drop-shadow-[0_24px_48px_rgba(0,0,0,0.65)] sm:h-[440px]" />
            </div>
          </div>
        </section>

        <Benefits en={en} lessons={ALL_LESSONS.length} />

        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
          <OpenStringsDemo en={en} />
        </section>

        <CurriculumTimeline levels={levels} en={en} />

        <section id="repertoire" className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-8 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold sm:text-4xl">
                {en ? "Pieces to play" : "Bản nhạc để chơi"}
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                {en
                  ? `${songs.length} folk songs, classical melodies, and études. Listen to every piece without an account.`
                  : `${songs.length} bài dân ca, cổ điển và bài luyện ngón. Nghe trọn mọi bài, không cần đăng nhập.`}
              </p>
            </div>
            <div className="btn-row flex flex-wrap gap-2">
              <Link href="/nghe-nhac" className="btn btn-gold !py-2 text-sm">
                {en ? "Listen to all" : "Nghe toàn bộ"} →
              </Link>
              <Link href="/ban-nhac" className="btn btn-ghost !py-2 text-sm">
                {en ? "Sheet music" : "Xem bản nhạc"}
              </Link>
            </div>
          </div>
          <RepertoireCarousel items={carouselItems} en={en} />
        </section>

        <TeachersSection en={en} />

        <FaqSection faqs={faqs} en={en} />

        <FinalCta en={en} />
      </main>

      <PublicFooter />
    </div>
  );
}
