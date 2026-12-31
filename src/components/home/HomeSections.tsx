import Link from "next/link";
import { Icon } from "@/components/art/Icons";
import { CLASSES_OPEN } from "@/lib/classes-open";
import type { Level } from "@/content/curriculum";

/** Lợi ích chính, viết theo điều người học nhận được. Dùng chung cho cả hai giao diện trang chủ. */
export function Benefits({ en, lessons }: { en: boolean; lessons: number }) {
  const items = en
    ? [
        { href: "/hoc-thu", icon: "tuner", title: "Know if you are high or low", desc: "Turn on the mic, play a note, and see how far off it is right away." },
        { href: "/giao-trinh", icon: "map", title: "Always know what comes next", desc: `${lessons} short lessons in 8 levels, from holding the bow to playing full pieces.` },
        { href: "/ban-nhac", icon: "piano", title: "Never practise alone", desc: "Piano, viola, and cello play with you. Slow them down to half speed when a passage is hard." },
        { href: "/practice", icon: "mic", title: "Hear what to fix", desc: "Record yourself and see which notes were off and where the rhythm slipped." },
        { href: "/posture", icon: "camera", title: "Check your posture", desc: "Your camera helps you check your shoulders and wrist. The video stays on your device.", badge: "Beta" },
        { href: "/classes", icon: "users", title: "Learn with your teacher", desc: "Join with an invite code, submit recordings, and get comments on the exact moment." },
      ]
    : [
        { href: "/hoc-thu", icon: "tuner", title: "Biết ngay bạn kéo cao hay thấp", desc: "Bật micro, kéo một nốt và thấy ngay nốt đó lệch bao nhiêu." },
        { href: "/giao-trinh", icon: "map", title: "Luôn biết hôm nay học gì", desc: `${lessons} bài ngắn trong 8 cấp độ, từ cách cầm vĩ đến chơi trọn bản nhạc.` },
        { href: "/ban-nhac", icon: "piano", title: "Không phải tập một mình", desc: "Piano, viola và cello đệm cùng bạn. Gặp đoạn khó thì cho chậm còn một nửa." },
        { href: "/practice", icon: "mic", title: "Nghe lại để biết cần sửa gì", desc: "Thu âm rồi xem nốt nào lệch và chỗ nào sai nhịp." },
        { href: "/posture", icon: "camera", title: "Tự kiểm tra tư thế", desc: "Camera giúp bạn xem lại vai và cổ tay. Video không rời khỏi máy bạn.", badge: "Beta" },
        { href: "/classes", icon: "users", title: "Học cùng giáo viên của bạn", desc: "Vào lớp bằng mã mời, nộp bản thu và nhận góp ý đúng từng đoạn." },
      ];
  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
      <h2 className="text-center font-display text-3xl font-bold sm:text-4xl">
        {en ? "Practise at home and know you are on track" : "Tự tập ở nhà mà vẫn biết mình đúng hay sai"}
      </h2>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {items.filter((it) => CLASSES_OPEN || it.href !== "/classes").map((it) => (
          <Link key={it.href} href={it.href} className="card flex gap-4 p-4 transition hover:-translate-y-0.5 hover:border-gold/35 sm:flex-col sm:p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold">
              <Icon name={it.icon} className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2 font-semibold text-cream">
                {it.title}
                {it.badge && <span className="chip !px-2 !py-0.5 text-xs text-amber">{it.badge}</span>}
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">{it.desc}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function CurriculumTimeline({ levels, en }: { levels: Level[]; en: boolean }) {
  return (
    <section id="curriculum" className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-bold sm:text-4xl">
            {en ? "8-Level Curriculum" : "Lộ trình 8 cấp độ"}
          </h2>
          <p className="mt-2 text-sm text-muted">
            {en ? "From holding your bow to Kreutzer, Bach, and Mozart." : "Từ cách cầm vĩ đầu tiên đến Kreutzer, Bach và Mozart."}
          </p>
        </div>
        <Link href="/giao-trinh" className="btn btn-ghost !py-2 text-sm">
          {en ? "View full syllabus" : "Xem chi tiết giáo trình"} →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {levels.map((l) => (
          <div key={l.id} className="card p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-2xl font-bold" style={{ color: `color-mix(in srgb, ${l.color} 55%, var(--color-cream))` }}>
                0{l.order}
              </span>
              <span className="chip !px-2 !py-0.5 text-xs">
                {l.lessons.length} {en ? "lessons" : "bài"}
              </span>
            </div>
            <h3 className="mt-2 font-display text-base font-bold sm:text-lg">{l.title}</h3>
            <p className="mt-1.5 hidden text-sm text-muted sm:block">{l.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function TeachersSection({ en }: { en: boolean }) {
  if (!CLASSES_OPEN) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
      <div className="card grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <span className="chip text-teal">{en ? "For Teachers & Studios" : "Dành cho giáo viên"}</span>
          <h2 className="font-display text-3xl font-bold sm:text-4xl">
            {en ? "Manage violin students in one place" : "Quản lý lớp học violin thật gọn"}
          </h2>
          <ul className="space-y-2 text-sm text-cream/85">
            <li>✓ {en ? "Students join with a 6-character invite code." : "Học viên vào lớp bằng mã mời 6 ký tự."}</li>
            <li>✓ {en ? "See who has submitted and who has not." : "Nhìn một bảng là biết ai đã nộp, ai chưa."}</li>
            <li>✓ {en ? "Comment on the exact moment in a recording, then grade it." : "Nghe bài nộp, góp ý đúng từng giây và chấm điểm."}</li>
          </ul>
          <Link href="/classes" className="btn btn-ghost">
            {en ? "Create a free class" : "Tạo lớp miễn phí"}
          </Link>
        </div>
        <div className="hidden rounded-2xl border border-white/10 bg-[#0d0a12] p-5 text-sm sm:block">
          <div className="mb-3 flex justify-between text-muted">
            <span>{en ? "Sample Class Matrix" : "Ví dụ bảng tiến độ"}</span>
            <span className="text-gold">{en ? "Sample" : "Ví dụ"}</span>
          </div>
          <div className="space-y-2">
            {[
              { n: en ? "Student A" : "Học viên A", a1: "92/100", a2: en ? "Submitted" : "Đã nộp" },
              { n: en ? "Student B" : "Học viên B", a1: "85/100", a2: en ? "Missing" : "Chưa nộp" },
            ].map((row) => (
              <div key={row.n} className="grid grid-cols-3 items-center gap-2 rounded-lg bg-white/[0.04] px-3 py-2">
                <span className="font-medium">{row.n}</span>
                <span className="text-teal">{row.a1}</span>
                <span className="text-muted">{row.a2}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ faqs, en }: { faqs: { q: string; a: string }[]; en: boolean }) {
  return (
    <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-8">
      <h2 className="mb-8 text-center font-display text-3xl font-bold sm:text-4xl">
        {en ? "Frequently Asked Questions" : "Câu hỏi thường gặp"}
      </h2>
      <div className="space-y-3">
        {faqs.map((f) => (
          <details key={f.q} className="card group p-5">
            <summary className="cursor-pointer list-none font-semibold text-cream group-open:text-gold">
              {f.q}
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function FinalCta({ en }: { en: boolean }) {
  return (
    <section className="mx-auto max-w-5xl px-4 py-16 sm:px-8">
      <div className="card woodgrain-bg border-gold/30 p-10 text-center sm:p-14">
        <h2 className="font-display text-3xl font-bold sm:text-5xl">
          {en ? "Ready for your first note?" : "Sẵn sàng cho nốt nhạc đầu tiên?"}
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-muted sm:text-base">
          {en ? "Try it with your microphone first. Sign up when you want to keep your progress." : "Thử ngay với micro. Khi muốn lưu tiến độ thì đăng ký, miễn phí."}
        </p>
        <div className="btn-row mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/hoc-thu" className="btn btn-gold">
            {en ? "Play your A string" : "Kéo thử dây La"}
          </Link>
          <Link href="/tai-app" className="btn btn-ghost">
            {en ? "Get the app" : "Tải ứng dụng"}
          </Link>
        </div>
      </div>
    </section>
  );
}
