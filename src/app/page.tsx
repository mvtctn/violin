import Link from "next/link";
import type { Metadata } from "next";
import { LEVELS, ALL_LESSONS } from "@/content/curriculum";
import { SONGS } from "@/content/songs";
import { levelsFor, songsFor } from "@/content/localize";
import { getLang } from "@/i18n/server";
import { ViolinSvg } from "@/components/ViolinArt";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { Icon, IconTile } from "@/components/art/Icons";
import { JsonLd, alternates, courseJsonLd, faqFor, faqJsonLd, orgJsonLd, siteDesc, websiteJsonLd } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return {
    title: {
      absolute:
        lang === "en"
          ? "Learn Violin Online Free for Complete Beginners | Violin Academy"
          : "Học Violin Online Miễn Phí Cho Người Mới Bắt Đầu | Violin Academy",
    },
    description: siteDesc(lang),
    alternates: alternates("/"),
  };
}

const FEATURES_VI = [
  { icon: "map", t: "Lộ trình tuần tự", d: `${LEVELS.length} cấp độ, ${ALL_LESSONS.length} bài học từ cầm đàn đến hòa tấu. Hoàn thành bài trước để mở bài sau.` },
  { icon: "mic", t: "Chấm điểm bằng micro", d: "Máy nhận cao độ khi bạn kéo đàn, báo lệch bao nhiêu cent và chấm từng nốt." },
  { icon: "piano", t: "Hòa tấu piano & cello", d: "Phần đệm tự động, chỉnh tốc độ, bật/tắt từng nhạc cụ – như có ban nhạc riêng." },
  { icon: "tuner", t: "Tuner lên dây", d: "Kim chỉ độ lệch theo thời gian thực, nốt chuẩn Sol–Rê–La–Mi để so tai." },
  { icon: "wave", t: "Ghi âm & nghe lại", d: "Lưu bản ghi vào tài khoản, nghe lại để thấy rõ tiến bộ theo tuần." },
  { icon: "trophy", t: "Huy hiệu & danh hiệu", d: "XP, chuỗi ngày tập, 7 danh hiệu từ Tập sự đến Bậc thầy Violin." },
  { icon: "calendar", t: "Lịch tập thông minh", d: "Lập lịch hằng tuần, xuất sang Google/Apple Calendar, nhật ký 12 tuần." },
  { icon: "flag", t: "Bài kiểm tra lên cấp", d: "Trắc nghiệm kèm câu hỏi nghe – đạt 80% để mở cấp tiếp theo." },
];

const FEATURES_EN = [
  { icon: "map", t: "Step-by-step path", d: `${LEVELS.length} levels and ${ALL_LESSONS.length} lessons from holding the violin to ensemble playing. Unlock each lesson as you go.` },
  { icon: "mic", t: "Microphone pitch scoring", d: "Detects your pitch as you bow, shows how many cents off you are and scores every note." },
  { icon: "piano", t: "Piano & cello play-along", d: "Generated accompaniment with tempo control and per-instrument toggles – like your own band." },
  { icon: "tuner", t: "Built-in tuner", d: "Real-time needle gauge plus G–D–A–E reference tones to tune by ear." },
  { icon: "wave", t: "Record & listen back", d: "Save takes to your account and hear your intonation and tone improve week by week." },
  { icon: "trophy", t: "Badges & ranks", d: "XP, practice streaks, and 7 ranks from Novice to Violin Master." },
  { icon: "calendar", t: "Smart practice schedule", d: "Weekly planner, export to Google or Apple Calendar, and a 12-week heatmap." },
  { icon: "flag", t: "Level-up tests", d: "Quizzes with ear-training audio clips – score 80% to unlock the next level." },
];

export default async function Home() {
  const lang = await getLang();
  const en = lang === "en";
  const levels = levelsFor(lang);
  const songs = songsFor(lang);
  const faq = faqFor(lang);
  const features = en ? FEATURES_EN : FEATURES_VI;

  return (
    <>
      <JsonLd data={[orgJsonLd(lang), websiteJsonLd(lang), courseJsonLd(lang), faqJsonLd(lang)]} />
      <PublicHeader />
      <main>
        {/* HERO */}
        <section className="relative overflow-hidden">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pt-10 pb-16 sm:px-8 md:grid-cols-[1.15fr_1fr] md:pt-16">
            <div className="animate-fade-up relative z-10">
              <span className="chip mb-5">
                <Icon name="violin" className="h-4 w-4 text-gold" />
                {en ? "Free · Bilingual VI/EN · For complete beginners" : "Miễn phí · Song ngữ Việt/Anh · Cho người mới bắt đầu"}
              </span>
              <h1 className="font-display text-5xl leading-[1.05] font-bold sm:text-6xl">
                {en ? (
                  <>
                    Learn Violin
                    <br />
                    <span className="text-gradient">from your first note</span>
                    <br />
                    to full ensemble.
                  </>
                ) : (
                  <>
                    Học Violin
                    <br />
                    <span className="text-gradient">từ nốt đầu tiên</span>
                    <br />
                    đến bản hòa tấu.
                  </>
                )}
              </h1>
              <p className="mt-6 max-w-lg text-lg text-cream/80">
                {en ? (
                  <>
                    Illustrated lessons with animations and live violin audio; exercises <strong>scored with your microphone</strong>; play along with <strong>piano & cello</strong>; recordings, schedule and awards – all in your browser.
                  </>
                ) : (
                  <>
                    Bài học có hình ảnh, hoạt hình và âm thanh violin; bài tập được <strong>chấm điểm bằng micro</strong>; chơi cùng <strong>piano & cello</strong>; ghi âm, lịch tập và giải thưởng – tất cả trong trình duyệt.
                  </>
                )}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/login" className="btn btn-gold !px-7 !py-3.5 text-lg">
                  {en ? "Start learning free →" : "Bắt đầu học miễn phí →"}
                </Link>
                <Link href="/giao-trinh" className="btn btn-ghost !py-3.5">
                  {en ? "View curriculum" : "Xem giáo trình"}
                </Link>
              </div>
              <dl className="mt-10 grid max-w-md grid-cols-3 gap-4">
                {[
                  [String(LEVELS.length), en ? "levels" : "cấp độ"],
                  [String(ALL_LESSONS.length), en ? "lessons" : "bài học"],
                  [String(SONGS.length), en ? "ensemble pieces" : "bài hòa tấu"],
                ].map(([n, l]) => (
                  <div key={l}>
                    <dt className="sr-only">{l}</dt>
                    <dd className="font-display text-4xl text-gold">{n}</dd>
                    <dd className="text-sm text-muted">{l}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="relative h-[460px] sm:h-[560px]" aria-hidden>
              <div className="absolute inset-10 rounded-full bg-gold/20 blur-3xl" />
              <ViolinSvg className="animate-float absolute top-1/2 left-1/2 h-full -translate-x-1/2 -translate-y-1/2" />
              {["♪", "♫", "♩", "♬", "♪"].map((n, i) => (
                <span key={i} className="float-note absolute font-display text-3xl text-gold" style={{ left: `${15 + i * 17}%`, bottom: "20%", animationDelay: `${i * 0.7}s` }}>
                  {n}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section className="mx-auto max-w-6xl px-4 sm:px-8" aria-labelledby="tinh-nang">
          <h2 id="tinh-nang" className="font-display text-4xl font-bold">
            {en ? (
              <>
                Everything a beginner needs, <span className="text-gradient">in one app</span>
              </>
            ) : (
              <>
                Mọi thứ người mới cần, <span className="text-gradient">trong một ứng dụng</span>
              </>
            )}
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <article key={f.t} className="card p-6 transition hover:-translate-y-1 hover:border-gold/30">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-gold/15 text-gold">
                  <Icon name={f.icon} className="h-6 w-6" />
                </span>
                <h3 className="mt-3 font-semibold">{f.t}</h3>
                <p className="mt-1 text-sm text-muted">{f.d}</p>
              </article>
            ))}
          </div>
        </section>

        {/* LEVELS */}
        <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-8" aria-labelledby="lo-trinh">
          <h2 id="lo-trinh" className="font-display text-4xl font-bold">
            {en ? "8-level learning path" : "Lộ trình 8 cấp độ"}
          </h2>
          <p className="mt-2 text-muted">{en ? "Progressive difficulty, with a test at the end of each level." : "Trình độ tăng dần, mỗi cấp kết thúc bằng một bài kiểm tra."}</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {levels.map((l) => (
              <li key={l.id} className="card relative overflow-hidden p-6">
                <div className="absolute -top-6 -right-2 font-display text-[120px] leading-none opacity-10" style={{ color: l.color }}>
                  {l.order}
                </div>
                <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: l.color }}>
                  {en ? `Level ${l.order}` : `Cấp ${l.order}`} · {l.tier}
                </div>
                <h3 className="mt-1 font-display text-2xl">{l.title}</h3>
                <p className="mt-2 text-sm text-muted">{l.description}</p>
                <ul className="mt-3 space-y-1.5 text-sm text-cream/80">
                  {l.lessons.map((ls) => (
                    <li key={ls.id} className="flex items-center gap-2">
                      <IconTile emoji={ls.icon} color={l.color} size="sm" />
                      <span>{ls.title}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        {/* ENSEMBLE */}
        <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-8">
          <div className="card grid items-center gap-8 overflow-hidden p-8 md:grid-cols-2">
            <div>
              <h2 className="font-display text-4xl font-bold">
                {en ? (
                  <>
                    Play along with <span className="text-gradient">piano & cello</span>
                  </>
                ) : (
                  <>
                    Chơi cùng <span className="text-gradient">piano & cello</span>
                  </>
                )}
              </h2>
              <p className="mt-3 text-cream/80">
                {en
                  ? "From Twinkle, Twinkle, Little Star and Beethoven’s Ode to Joy to Bach’s Minuet in G and Pachelbel’s Canon in D. Accompaniment is generated from chords, with full tempo and instrument controls."
                  : "Từ “Lấp lánh ngôi sao nhỏ”, “Khúc ca Niềm vui” của Beethoven đến Minuet Sol trưởng và Canon cung Rê của Pachelbel. Phần đệm được tạo theo hợp âm, bạn điều chỉnh tốc độ và từng nhạc cụ."}
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {songs.slice(0, 10).map((s) => (
                  <li key={s.id} className="chip">
                    {s.title}
                  </li>
                ))}
                {songs.length > 10 && (
                  <li className="chip !bg-gold/15 !text-gold">
                    +{songs.length - 10} {en ? "more pieces" : "bài khác"}
                  </li>
                )}
              </ul>
            </div>
            <div className="flex justify-center gap-6" aria-hidden>
              {[
                { icon: "violin", color: "#e2b45b", delay: "0s" },
                { icon: "piano", color: "#6c8fe0", delay: "0.9s" },
                { icon: "wave", color: "#c55d8a", delay: "1.8s" },
              ].map((it) => (
                <div key={it.icon} className="animate-float grid h-24 w-24 place-items-center rounded-3xl border border-white/10" style={{ background: `${it.color}22`, color: it.color, animationDelay: it.delay }}>
                  <Icon name={it.icon} className="h-12 w-12" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto mt-20 max-w-3xl px-4 sm:px-8" aria-labelledby="hoi-dap">
          <h2 id="hoi-dap" className="text-center font-display text-4xl font-bold">
            {en ? "Frequently asked questions" : "Câu hỏi thường gặp"}
          </h2>
          <div className="mt-8 space-y-3">
            {faq.map((f) => (
              <details key={f.q} className="card group p-5">
                <summary className="cursor-pointer list-none font-semibold">
                  <span className="mr-2 text-gold group-open:rotate-90">›</span>
                  {f.q}
                </summary>
                <p className="mt-3 text-cream/80">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link href="/login" className="btn btn-gold !px-8 !py-4 text-lg">
              {en ? "Create an account & start lesson 1" : "Tạo tài khoản & bắt đầu bài 1"}
            </Link>
          </div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
