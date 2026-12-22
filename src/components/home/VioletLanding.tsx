import Link from "next/link";
import { OpenStringsDemo } from "@/components/home/OpenStringsDemo";
import { FaqSection } from "@/components/home/HomeSections";

export function VioletLanding({
  en,
  songsCount,
  lessonsCount,
  levelsCount,
  faqs,
}: {
  en: boolean;
  songsCount: number;
  lessonsCount: number;
  levelsCount: number;
  faqs: { q: string; a: string }[];
}) {
  const tiles = [
    {
      title: en ? `${levelsCount}-Level Path` : `Lộ trình ${levelsCount} cấp độ`,
      sub: en ? `${lessonsCount} structured lessons` : `${lessonsCount} bài học bài bản`,
      dot: "#9cd3a2",
    },
    {
      title: en ? `${songsCount} Ensemble Pieces` : `${songsCount} bản hòa tấu`,
      sub: en ? "Piano, Viola & Cello backing" : "Đệm Piano, Viola & Cello thật",
      dot: "#925cff",
    },
    {
      title: en ? "AudioWorklet Tuner" : "Tuner YIN chuẩn xác",
      sub: en ? "Real-time ±1 cent meter" : "Đo cao độ ±1 cent tức thì",
      dot: "#4493f0",
    },
    {
      title: en ? "Remote Studio" : "Hòa tấu từ xa",
      sub: en ? "WebRTC + Timeline + LUFS" : "WebRTC + Dựng đa bè + LUFS",
      dot: "#f59e0b",
    },
  ];

  const painPoints = [
    {
      title: en ? "Out-of-tune strings" : "Lên dây dễ đứt, khó nghe",
      desc: en
        ? "Beginners struggle to hear fifths. Violit's YIN tuner shows exact cents in real time."
        : "Người mới khó tự phân biệt cao độ. Tuner YIN hiển thị độ lệch cent trực quan ngay trên trình duyệt.",
    },
    {
      title: en ? "Boring solo practice" : "Tập một mình dễ chán",
      desc: en
        ? `Practise ${songsCount} pieces over real piano, viola, and cello accompaniment at any tempo.`
        : `Chơi cùng dàn đệm Piano, Viola, Cello mẫu thật với ${songsCount} bản nhạc, chỉnh tempo tự do.`,
    },
    {
      title: en ? "No posture feedback" : "Sai tư thế không ai sửa",
      desc: en
        ? "On-device MediaPipe Pose & Hand checks bow arm and wrist angle without uploading video."
        : "MediaPipe Pose/Hand kiểm tra góc vai và cổ tay ngay trên máy, không gửi video lên server.",
    },
    {
      title: en ? "Disconnected teachers" : "Giáo viên & học viên rời rạc",
      desc: en
        ? "Timestamped audio comments, rubric grading, and automatic Resend email alerts."
        : "Học viên thu âm nộp bài, giáo viên nhận xét theo từng giây và tự động báo qua Email.",
    },
  ];

  return (
    <div className="violet-shell">
      {/* 1. Centered Hero */}
      <section className="relative overflow-hidden px-4 pt-16 pb-16 sm:px-8 sm:pt-24">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mb-4 text-xs font-semibold tracking-[0.16em] text-[#925cff] uppercase">
            {en ? "Free Bilingual Violin Academy" : "Học viện Violin trực tuyến miễn phí"}
          </div>
          <h1 className="mx-auto max-w-3xl text-4xl leading-[1.15] font-semibold tracking-[-0.025em] sm:text-5xl lg:text-[52px]">
            {en ? "Master Violin from Zero, Precision Every Note" : "Học Violin từ con số 0, chuẩn xác từng nốt nhạc"}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed opacity-80 sm:text-lg">
            {en
              ? `Interactive ${levelsCount}-level curriculum, ${songsCount} real-sample ensemble pieces, YIN tuner, local posture AI, and remote ensemble studio — 100% free in your browser.`
              : `Giáo trình ${levelsCount} cấp độ, ${songsCount} bản hòa tấu mẫu thật, Tuner YIN, chấm tư thế cục bộ và phòng thu hòa tấu từ xa — miễn phí 100% ngay trên trình duyệt.`}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link href="/hoc-thu" className="violet-cta-white inline-flex h-11 items-center px-6 text-sm">
              <span className="violet-cta-gradient">{en ? "Try Lesson 1 Free →" : "Học thử Bài 1 ngay →"}</span>
            </Link>
            <Link
              href="/len-day-violin"
              className="inline-flex h-11 items-center rounded-[10px] border border-white/15 bg-white/5 px-6 text-sm font-semibold backdrop-blur transition hover:border-[#925cff]/60 hover:bg-white/10"
            >
              {en ? "Open Violin Tuner →" : "Mở Tuner lên dây →"}
            </Link>
          </div>
        </div>

        {/* Orchestration Visual Diagram (violet.io style) */}
        <div className="violet-dot-grid mx-auto mt-14 max-w-5xl rounded-3xl border border-white/15 p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-xs opacity-85">
            <span className="font-mono tracking-wider uppercase">VIOLIT ORCHESTRATION ENGINE</span>
            <span className="rounded-full border border-[#7d4de5]/50 bg-[#7d4de5]/15 px-3 py-0.5 font-semibold text-[#7d4de5]">
              {en ? "Zero Install · Web Audio + MediaPipe" : "Không cần cài đặt · Web Audio + MediaPipe"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.title} className="violet-glass-card rounded-2xl p-5">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: t.dot, boxShadow: `0 0 12px ${t.dot}` }} />
                <div className="mt-3 text-base font-semibold">{t.title}</div>
                <div className="mt-1 text-xs opacity-75">{t.sub}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="violet-horizon-beam mx-auto mt-16 max-w-5xl" />
      </section>

      {/* 2. Pain Points & Concentric Integration Hub */}
      <section id="features" className="mx-auto max-w-5xl px-4 py-16 sm:px-8">
        <div className="text-center">
          <div className="text-xs font-semibold tracking-[0.16em] text-[#925cff] uppercase">
            {en ? "Built for Real Practice" : "Giải quyết trọn vẹn nỗi đau tự học"}
          </div>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
            {en ? "Everything needed to go from open strings to ensemble" : "Mọi công cụ cần thiết trên một nền tảng duy nhất"}
          </h2>
        </div>

        <div className="mt-12 grid gap-8 sm:grid-cols-2">
          {painPoints.map((p) => (
            <div key={p.title} className="text-center sm:px-4">
              <h3 className="text-xl font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed opacity-75">{p.desc}</p>
            </div>
          ))}
        </div>

        {/* Concentric rings + "+" hub */}
        <div className="relative mt-12 flex flex-col items-center justify-center py-8">
          <div className="grid h-28 w-28 place-items-center rounded-full border border-white/15">
            <div className="grid h-20 w-20 place-items-center rounded-full border border-white/20">
              <Link
                href="/am-giai-violin"
                aria-label="Explore tools"
                className="grid h-12 w-12 place-items-center rounded-full bg-[#7d4de5] text-2xl font-bold text-white shadow-[0_0_32px_rgba(125,77,229,0.8)] transition hover:scale-105"
              >
                +
              </Link>
            </div>
          </div>
          <Link
            href="/metronome"
            className="mt-6 rounded-full border border-white/15 bg-white/5 px-5 py-2 text-xs font-semibold backdrop-blur transition hover:border-[#925cff]/60"
          >
            {en ? "Explore All Free Tools →" : "Khám phá bộ công cụ miễn phí →"}
          </Link>
        </div>
      </section>

      {/* 3. Interactive Open Strings & Repertoire Split */}
      <section id="curriculum" className="mx-auto max-w-6xl space-y-20 px-4 py-12 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="text-xs font-semibold tracking-[0.16em] text-[#925cff] uppercase">
              {en ? "Instant Sound Engine" : "Âm thanh mẫu thu thật"}
            </div>
            <h3 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              {en ? "Hear & tune all 4 open strings in seconds" : "Nghe & lên dây 4 dây buông chỉ trong vài giây"}
            </h3>
            <p className="text-sm leading-relaxed opacity-80 sm:text-base">
              {en
                ? "Tap any string to hear exact concert pitch (A4 = 440 Hz), then switch to the YIN microphone tuner or 1st-position fingerboard."
                : "Chạm từng dây để nghe cao độ chuẩn A4 = 440 Hz, hoặc mở Tuner micro & Bản đồ thế tay số 1 để luyện cao độ từng cent."}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/am-giai-violin" className="rounded-lg bg-[#ebebeb] px-4 py-2 text-xs font-semibold text-[#120e1d] transition hover:bg-white">
                {en ? "Explore Scales" : "Xem Âm giai & Thế tay"}
              </Link>
              <Link href="/giao-trinh" className="rounded-lg bg-[#222222] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#333333]">
                {en ? "View Syllabus" : "Xem Giáo trình"}
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7">
            <OpenStringsDemo en={en} />
          </div>
        </div>

        {/* 4. Remote Ensemble & Classes Split */}
        <div id="repertoire" className="grid items-center gap-10 lg:grid-cols-12">
          <div className="violet-glass-card violet-dot-grid rounded-3xl p-6 lg:col-span-6">
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 px-4 py-3">
                <span className="font-mono font-semibold text-teal">01 · Violin I &amp; II</span>
                <span className="opacity-80">WebRTC Mesh + HQ Record</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 px-4 py-3">
                <span className="font-mono font-semibold text-[#7d4de5]">02 · Timeline &amp; FX</span>
                <span className="opacity-80">Drag · Trim · Fade · Noise Gate</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 px-4 py-3">
                <span className="font-mono font-semibold text-[#2563EB]">03 · ITU-R BS.1770-4</span>
                <span className="opacity-80">-14 / -16 LUFS WAV Export</span>
              </div>
            </div>
          </div>
          <div className="space-y-4 lg:col-span-6">
            <div className="text-xs font-semibold tracking-[0.16em] text-[#925cff] uppercase">
              {en ? "Collaborative Studio" : "Phòng thu Hòa tấu từ xa"}
            </div>
            <h3 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              {en ? "Play together across cities, mix multi-track in browser" : "Kéo đàn cùng bạn bè từ xa, dựng đa bè ngay trên web"}
            </h3>
            <p className="text-sm leading-relaxed opacity-80 sm:text-base">
              {en
                ? "Join live WebRTC jam rooms, record high-quality takes with latency calibration, edit tracks on a visual timeline, and export mastered WAVs."
                : "Vào phòng Live WebRTC theo nhịp, thu từng bè có cân chỉnh độ trễ, kéo-thả cắt ghép trên timeline và xuất bản WAV chuẩn phát hành."}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/login" className="rounded-lg bg-[#ebebeb] px-4 py-2 text-xs font-semibold text-[#120e1d] transition hover:bg-white">
                {en ? "Open Studio Free" : "Mở phòng thu miễn phí"}
              </Link>
              <Link href="/metronome" className="rounded-lg bg-[#222222] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#333333]">
                {en ? "Online Metronome" : "Máy đếm nhịp"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FAQ */}
      <FaqSection faqs={faqs} en={en} />

      {/* 6. Bottom Horizon CTA */}
      <section className="px-4 pt-8 pb-20 sm:px-8">
        <div className="violet-horizon-beam mx-auto mb-14 max-w-5xl" />
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
            {en ? "Start playing violin today — 100% free" : "Bắt đầu kéo nốt đầu tiên ngay hôm nay"}
          </h2>
          <p className="mt-3 text-sm opacity-75 sm:text-base">
            {en ? "No credit card, no install. Open Lesson 1 or sign in with Google in one click." : "Không cần thẻ, không cần cài đặt. Học thử ngay hoặc đăng nhập Google trong 1 chạm."}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-4">
            <Link href="/hoc-thu" className="violet-cta-white inline-flex h-11 items-center px-6 text-sm">
              <span className="violet-cta-gradient">{en ? "Try Lesson 1 →" : "Học thử Bài 1 →"}</span>
            </Link>
            <Link
              href="/login"
              className="inline-flex h-11 items-center rounded-[10px] border border-white/15 bg-white/5 px-6 text-sm font-semibold backdrop-blur transition hover:border-[#925cff]/60"
            >
              {en ? "Sign in Free →" : "Đăng nhập miễn phí →"}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
