import Link from "next/link";
import type { Metadata } from "next";
import { getLang, urlLang } from "@/i18n/server";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { PracticeMetronome } from "@/components/practice/PracticeMetronome";
import { JsonLd, SITE_URL, alternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  return {
    title: en
      ? "Free Online Violin Metronome – Tap Tempo, Subdivisions & Speed Trainer"
      : "Máy đếm nhịp Violin online miễn phí – Tap Tempo & Tăng tốc độ",
    description: en
      ? "Free online metronome built for violin practice: 2/4, 3/4, 4/4, 6/8, subdivisions, woodblock click, tap tempo, and automatic speed-up trainer."
      : "Máy đếm nhịp violin online miễn phí: đủ nhịp 2/4, 3/4, 4/4, 6/8, chia phách nhỏ, tiếng woodblock êm tai, Tap Tempo và chế độ tự tăng BPM.",
    alternates: alternates("/metronome", await urlLang()),
  };
}

const TIPS_VI = [
  ["Kéo dây buông ở 60 BPM", "Đặt nhịp 4/4, 60 BPM. Kéo hết chiều dài vĩ 4 phách xuống, 4 phách lên để giữ tốc độ vĩ đều."],
  ["Chia phách đôi & chùm ba", "Bật chia phách (×2, ×3, ×4) khi tập các đoạn móc đơn, liên ba hoặc chạy ngón Wohlfahrt / Kreutzer."],
  ["Tự tăng tốc độ (Speed-up)", "Bắt đầu ở tốc độ thoải mái (70% tempo), cài tăng +4 BPM sau mỗi 4 ô nhịp để luyện chắc tay trái."],
  ["Tap Tempo theo bản nhạc", "Gõ 4 lần vào nút Tap để bắt đúng nhịp bài nhạc bạn đang nghe hoặc chuẩn bị hòa tấu."],
];

const TIPS_EN = [
  ["Open-string long bows at 60 BPM", "Set 4/4 at 60 BPM. Bow full length for 4 beats down and 4 beats up to keep bow speed even."],
  ["Use subdivisions for fast passages", "Enable ×2, ×3, or ×4 subdivisions when practicing eighth notes, triplets, or Wohlfahrt/Kreutzer etudes."],
  ["Gradual speed-up trainer", "Start at a relaxed 70% tempo and step up +4 BPM every 4 bars to build clean left-hand accuracy."],
  ["Tap Tempo to match any piece", "Tap 4 times to lock onto the exact BPM of a recording or ensemble piece."],
];

export default async function PublicMetronomePage() {
  const lang = await getLang();
  const en = lang === "en";
  const tips = en ? TIPS_EN : TIPS_VI;

  const schema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: en ? "Violit Online Violin Metronome" : "Máy đếm nhịp Violin online Violit",
    url: `${SITE_URL}/metronome`,
    applicationCategory: "MusicApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "VND" },
  };

  return (
    <>
      <JsonLd data={schema} />
      <PublicHeader />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <h1 className="font-display text-4xl font-bold sm:text-5xl">
          {en ? (
            <>
              Online <span className="text-gradient">Violin</span> Metronome
            </>
          ) : (
            <>
              Máy đếm nhịp <span className="text-gradient">Violin</span> online
            </>
          )}
        </h1>
        <p className="mt-3 max-w-2xl text-cream/80">
          {en
            ? "Web Audio precision metronome with woodblock sound, beat subdivisions, Tap Tempo, and automatic BPM speed-up — free, no ads, runs in your browser."
            : "Máy đếm nhịp chính xác bằng Web Audio với tiếng woodblock êm tai, chia phách, Tap Tempo và tự tăng tốc độ BPM — miễn phí, không quảng cáo."}
        </p>

        <div className="mt-8">
          <PracticeMetronome />
        </div>

        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">
            {en ? "How to practice violin with a metronome" : "4 bài tập violin hiệu quả với máy đếm nhịp"}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {tips.map(([title, desc], i) => (
              <div key={title} className="card flex gap-4 p-5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold font-bold text-ink">{i + 1}</span>
                <div>
                  <h3 className="font-semibold text-cream">{title}</h3>
                  <p className="mt-1 text-sm text-cream/80">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="card mt-10 flex flex-wrap items-center justify-between gap-4 p-6">
          <p className="text-base sm:text-lg">
            {en
              ? "Want to practice with real-sample accompaniment, tuner, and 8-level lessons?"
              : "Muốn tập cùng Tuner, Drone cao độ và giáo trình violin 8 cấp độ miễn phí?"}
          </p>
          <div className="btn-row flex flex-wrap gap-2">
            <Link href="/am-giai-violin" className="btn btn-ghost">
              {en ? "Scale & Fingerboard →" : "Xem thế tay & âm giai →"}
            </Link>
            <Link href="/login" className="btn btn-gold">
              {en ? "Start free →" : "Học miễn phí →"}
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
