import Link from "next/link";
import type { Metadata } from "next";
import { getLang, urlLang } from "@/i18n/server";
import { Tuner } from "@/components/audio/Tuner";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { JsonLd, SITE_URL, alternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const en = lang === "en";
  return {
    title: en ? "Free Online Violin Tuner – G D A E" : "Tuner lên dây Violin online miễn phí – Sol Rê La Mi (G D A E)",
    description: en
      ? "Free online violin tuner using your microphone: real-time pitch detection, cents gauge, and G3–D4–A4–E5 reference tones with a step-by-step tuning guide."
      : "Tuner violin online dùng micro: nhận cao độ theo thời gian thực, hiện độ lệch cent, phát nốt chuẩn G3–D4–A4–E5. Kèm hướng dẫn lên dây violin từng bước cho người mới.",
    alternates: alternates("/len-day-violin", await urlLang()),
  };
}

const STEPS_VI = [
  ["Cho phép micro", "Mở trang trong yên tĩnh, bấm “Bật micro & lên dây” và cho phép trình duyệt dùng micro."],
  ["Lên dây La (A4 = 440 Hz) trước", "Kéo dây La buông. Kim lệch trái là thấp, lệch phải là cao; chỉnh tới khi kim nằm trong vùng xanh ±5 cent."],
  ["Dùng vít tinh chỉnh khi lệch ít", "Vặn theo chiều kim đồng hồ để cao lên, ngược chiều để thấp xuống."],
  ["Dùng trục lên dây khi lệch nhiều", "Vặn từng chút và ấn nhẹ trục vào trong để giữ chặt. Tiếp cận nốt từ phía thấp lên."],
  ["Lần lượt dây Rê (D4), Sol (G3), Mi (E5)", "Sau cùng kiểm tra lại dây La vì lực căng thay đổi khi chỉnh dây khác."],
];

const STEPS_EN = [
  ["Allow microphone access", "Find a quiet spot, click “Turn on mic & tune” and allow your browser to use the microphone."],
  ["Tune A (A4 = 440 Hz) first", "Bow the open A string. Needle left means flat, right means sharp; aim for the green ±5 cent zone."],
  ["Use fine tuners for small changes", "Turn clockwise to raise the pitch, anticlockwise to lower it."],
  ["Use pegs for larger changes", "Turn a little at a time while pressing gently inwards so the peg holds. Always approach from below."],
  ["Next tune D (D4), G (G3), E (E5)", "Finish by re-checking A, since adjusting the other strings shifts overall tension."],
];

export default async function TuningPublic() {
  const lang = await getLang();
  const en = lang === "en";
  const steps = en ? STEPS_EN : STEPS_VI;

  const howto = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: en ? "How to tune a violin with an online tuner" : "Cách lên dây violin bằng tuner",
    inLanguage: lang,
    url: `${SITE_URL}/len-day-violin`,
    tool: [{ "@type": "HowToTool", name: en ? "Online violin tuner (microphone)" : "Tuner violin online (micro)" }],
    step: steps.map(([n, t], i) => ({ "@type": "HowToStep", position: i + 1, name: n, text: t })),
  };

  return (
    <>
      <JsonLd data={howto} />
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
        <h1 className="font-display text-4xl font-bold sm:text-5xl">
          {en ? (
            <>
              Online <span className="text-gradient">Violin</span> Tuner
            </>
          ) : (
            <>
              Tuner lên dây <span className="text-gradient">Violin</span> online
            </>
          )}
        </h1>
        <p className="mt-3 max-w-2xl text-cream/80">
          {en ? (
            <>
              The four violin strings from lowest to highest: <strong>G (G3, 196 Hz)</strong>, <strong>D (D4, 293.7 Hz)</strong>, <strong>A (A4, 440 Hz)</strong>, <strong>E (E5, 659.3 Hz)</strong>. Free, runs right in your browser, no install needed.
            </>
          ) : (
            <>
              Bốn dây violin từ trầm đến bổng: <strong>Sol (G3, 196 Hz)</strong>, <strong>Rê (D4, 293,7 Hz)</strong>, <strong>La (A4, 440 Hz)</strong>, <strong>Mi (E5, 659,3 Hz)</strong>. Tuner miễn phí, chạy ngay trong trình duyệt, không cần cài đặt.
            </>
          )}
        </p>
        <div className="mt-8">
          <Tuner />
        </div>
        <section className="mt-12">
          <h2 className="font-display text-3xl">{en ? "How to tune a violin step by step" : "Cách lên dây violin từng bước"}</h2>
          <ol className="mt-4 grid gap-3 md:grid-cols-2">
            {steps.map(([n, t], i) => (
              <li key={n} className="card flex gap-4 p-5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold font-bold text-ink">{i + 1}</span>
                <div>
                  <h3 className="font-semibold">{n}</h3>
                  <p className="mt-1 text-sm text-cream/80">{t}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <div className="card mt-12 flex flex-wrap items-center justify-between gap-4 p-6">
          <p className="text-lg">{en ? "In tune and ready? Start your first lesson – completely free." : "Đã lên dây xong? Bắt đầu bài học đầu tiên – miễn phí."}</p>
          <Link href="/login" className="btn btn-gold">
            {en ? "Start learning →" : "Học violin ngay →"}
          </Link>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
