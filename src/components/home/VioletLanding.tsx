import Link from "next/link";
import type { Level } from "@/content/curriculum";
import { Benefits, CurriculumTimeline, FaqSection, TeachersSection } from "@/components/home/HomeSections";
import { OpenStringsDemo } from "@/components/home/OpenStringsDemo";
import { RepertoireCarousel, type SongCardItem } from "@/components/home/RepertoireCarousel";

export function VioletLanding({
  en,
  songsCount,
  lessonsCount,
  levels,
  songs,
  faqs,
}: {
  en: boolean;
  songsCount: number;
  lessonsCount: number;
  levels: Level[];
  songs: SongCardItem[];
  faqs: { q: string; a: string }[];
}) {
  const facts = [
    { v: levels.length, l: en ? "levels" : "cấp độ", dot: "#9cd3a2" },
    { v: lessonsCount, l: en ? "short lessons" : "bài học ngắn", dot: "#925cff" },
    { v: songsCount, l: en ? "pieces" : "bản nhạc", dot: "#4493f0" },
  ];
  const cta = en ? "Play your A string →" : "Kéo thử dây La →";

  return (
    <div className="violet-shell">
      <section className="relative overflow-hidden px-4 pt-14 pb-4 sm:px-8 sm:pt-24">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mb-4 text-xs font-semibold tracking-[0.16em] text-[#925cff] uppercase">
            {en ? "Free · English and Vietnamese" : "Miễn phí · Tiếng Việt và tiếng Anh"}
          </div>
          <h1 className="mx-auto max-w-3xl text-4xl leading-[1.15] font-semibold tracking-[-0.025em] sm:text-5xl lg:text-[52px]">
            {en ? "Learn violin from zero, guided on every note" : "Học Violin từ con số 0, chuẩn xác từng nốt nhạc"}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed opacity-80 sm:text-lg">
            {en
              ? "Play into your microphone and see right away if a note is high or low. Learn in short lessons and practise along with piano, viola, and cello."
              : "Kéo đàn trước micro và biết ngay nốt cao hay thấp. Học từng bài ngắn, tập cùng tiếng đệm piano, viola và cello."}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <Link href="/hoc-thu" className="violet-cta-white inline-flex h-12 w-full items-center justify-center px-7 sm:w-auto text-base">
              <span className="violet-cta-gradient">{cta}</span>
            </Link>
            <span className="text-sm opacity-75">{en ? "No account, nothing to install" : "Không cần đăng nhập hay cài đặt"}</span>
          </div>
        </div>

        <div className="mx-auto mt-10 grid max-w-3xl grid-cols-3 gap-3 sm:gap-4">
          {facts.map((f) => (
            <div key={f.l} className="violet-glass-card rounded-2xl p-3 text-center sm:p-5">
              <div className="flex items-center justify-center gap-2 text-2xl font-semibold tabular-nums sm:text-3xl">
                <span className="h-2 w-2 rounded-full" style={{ background: f.dot, boxShadow: `0 0 12px ${f.dot}` }} />
                {f.v}
              </div>
              <div className="mt-1 text-sm opacity-75">{f.l}</div>
            </div>
          ))}
        </div>

        <div className="violet-horizon-beam mx-auto mt-12 max-w-5xl" />
      </section>

      <Benefits en={en} lessons={lessonsCount} />

      <section className="mx-auto max-w-6xl px-4 py-4 sm:px-8">
        <OpenStringsDemo en={en} />
      </section>

      <CurriculumTimeline levels={levels} en={en} />

      <section id="repertoire" className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-8 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold sm:text-4xl">{en ? "Pieces to play" : "Bản nhạc để chơi"}</h2>
            <p className="mt-2 text-sm text-muted">
              {en
                ? `${songsCount} folk songs, classical melodies, and études. Listen to every piece without an account.`
                : `${songsCount} bài dân ca, cổ điển và bài luyện ngón. Nghe trọn mọi bài, không cần đăng nhập.`}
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
        <RepertoireCarousel items={songs} en={en} />
      </section>

      <TeachersSection en={en} />

      <FaqSection faqs={faqs} en={en} />

      <section className="px-4 pt-4 pb-16 sm:px-8">
        <div className="violet-horizon-beam mx-auto mb-12 max-w-5xl" />
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
            {en ? "Play your first note today" : "Kéo nốt đầu tiên ngay hôm nay"}
          </h2>
          <p className="mt-3 opacity-75">
            {en ? "Try it first. Sign up when you want to keep your progress." : "Thử trước đã. Khi muốn lưu tiến độ thì đăng ký, miễn phí."}
          </p>
          <Link href="/hoc-thu" className="violet-cta-white mt-7 inline-flex h-12 w-full items-center justify-center px-7 sm:w-auto text-base">
            <span className="violet-cta-gradient">{cta}</span>
          </Link>
          <p className="mt-4 text-sm">
            <Link href="/tai-app" className="inline-flex min-h-11 items-center underline underline-offset-4 opacity-80 hover:opacity-100">
              {en ? "Get the Android or iPhone app" : "Tải ứng dụng cho Android, iPhone"}
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
