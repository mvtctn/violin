import Link from "next/link";
import type { Metadata } from "next";
import { getLang, urlLang } from "@/i18n/server";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { ScaleExplorerClient } from "@/components/ScaleExplorerClient";
import { JsonLd, SITE_URL, alternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  return {
    title: en
      ? "Violin Scales & 1st-Position Fingerboard Chart (with Audio)"
      : "Âm giai & Bản đồ thế tay Violin số 1 – Nghe mẫu âm thanh thật",
    description: en
      ? "Interactive 1st-position violin fingerboard chart and common scales (G, D, A, C major and minor) with real violin audio playback."
      : "Tra cứu thế bấm ngón tay violin thế 1 trên 4 dây G-D-A-E và nghe mẫu âm giai Sol trưởng, Rê trưởng, La trưởng, Đô trưởng miễn phí.",
    alternates: alternates("/am-giai-violin", await urlLang()),
  };
}

export default async function PublicScalesPage() {
  const lang = await getLang();
  const en = lang === "en";

  const schema = {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: en ? "Violin Scales & 1st-Position Fingerboard Chart" : "Âm giai & Bản đồ thế tay Violin",
    url: `${SITE_URL}/am-giai-violin`,
    inLanguage: lang,
    isAccessibleForFree: true,
  };

  return (
    <>
      <JsonLd data={schema} />
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
        <h1 className="font-display text-4xl font-bold sm:text-5xl">
          {en ? (
            <>
              Violin <span className="text-gradient">Scales</span> &amp; Fingerboard
            </>
          ) : (
            <>
              Âm giai &amp; Thế tay <span className="text-gradient">Violin</span>
            </>
          )}
        </h1>
        <p className="mt-3 max-w-2xl text-cream/80">
          {en
            ? "Explore 1st-position finger placement across G, D, A, and E strings. Tap any note or play the full scale to train your ear."
            : "Tra cứu nhanh vị trí ngón bấm thế 1 trên 4 dây Sol – Rê – La – Mi. Bấm từng nốt hoặc phát cả âm giai để luyện tai nghe cao độ."}
        </p>

        <div className="mt-8">
          <ScaleExplorerClient />
        </div>

        <div className="card mt-10 flex flex-wrap items-center justify-between gap-4 p-6">
          <p className="text-base sm:text-lg">
            {en
              ? "Ready to check your own intonation with a cello drone and YIN pitch meter?"
              : "Muốn kéo đàn trực tiếp trên nền Drone và đo cao độ chuẩn từng cent?"}
          </p>
          <div className="btn-row flex flex-wrap gap-2">
            <Link href="/len-day-violin" className="btn btn-ghost">
              {en ? "Violin Tuner →" : "Mở Tuner lên dây →"}
            </Link>
            <Link href="/login" className="btn btn-gold">
              {en ? "Start free →" : "Mở phòng luyện tập →"}
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
