import Link from "next/link";
import { Icon } from "@/components/art/Icons";
import type { Level } from "@/content/curriculum";
import { HomePwaBtn } from "./HomePwaBtn";

export function HowItWorks({ en }: { en: boolean }) {
  const steps = en
    ? [
        { icon: "book", title: "1. Learn", desc: "Short 8–20 min bilingual lessons from open strings to shifting and vibrato." },
        { icon: "piano", title: "2. Play Along", desc: "Practice with piano, viola, cello, and woodblock metronome at 50–125% tempo." },
        { icon: "mic", title: "3. Record & Analyze", desc: "Get local pitch, rhythm, vibrato, and tone metrics right in your browser." },
        { icon: "award", title: "4. Pass & Certify", desc: "Take level exams and download bilingual QR-verified PDF certificates." },
      ]
    : [
        { icon: "book", title: "1. Học bài", desc: "Bài học ngắn 8–20 phút song ngữ từ dây buông đến chuyển thế và rung." },
        { icon: "piano", title: "2. Luyện cùng đệm", desc: "Hòa tấu với piano, viola, cello và metronome gỗ ở tốc độ 50–125%." },
        { icon: "mic", title: "3. Ghi âm & Phân tích", desc: "Chấm cao độ, nhịp, vibrato và âm sắc trực tiếp ngay trên trình duyệt." },
        { icon: "award", title: "4. Thi lên cấp & Chứng chỉ", desc: "Vượt qua bài kiểm tra để tải chứng chỉ PDF có đủ dấu tiếng Việt và mã QR." },
      ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
      <div className="mb-10 text-center">
        <h2 className="font-display text-3xl font-bold sm:text-4xl">
          {en ? "How you learn on Violit" : "Học violin trên Violit như thế nào?"}
        </h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s) => (
          <div key={s.title} className="card p-6">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gold/15 text-gold">
              <Icon name={s.icon} className="h-5 w-5" />
            </span>
            <h3 className="mt-4 font-display text-xl font-bold">{s.title}</h3>
            <p className="mt-2 text-sm text-muted">{s.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function FeatureBento({ en }: { en: boolean }) {
  const groups = en
    ? [
        {
          name: "Learn",
          items: [
            { href: "/giao-trinh", icon: "map", title: "8-Level Curriculum", desc: "Sequential path from posture to Kreutzer, Bach, Mozart, and Beethoven." },
            { href: "/sheet", icon: "sheet", title: "Interactive Sheet Music", desc: "Follow-along cursor, A–B bar loops, ±12 transpose, and private MusicXML upload.", badge: "Beta" },
            { href: "/dashboard", icon: "clock", title: "Today's Plan (SM-2)", desc: "15-minute adaptive practice routine with skill radar chart." },
          ],
        },
        {
          name: "Practice",
          items: [
            { href: "/len-day-violin", icon: "tuner", title: "AudioWorklet YIN Tuner", desc: "Sub-cent pitch accuracy directly in your browser." },
            { href: "/intonation", icon: "wave", title: "Intonation Drone Lab", desc: "Pure Just Intonation vs Equal temperament with live beat readout." },
            { href: "/ensemble", icon: "piano", title: "Real-Sample Ensemble", desc: "Self-hosted FluidR3_GM & OpenAIR room reverb (0 external CDN)." },
            { href: "/hero", icon: "sparkle", title: "Violin Hero", desc: "Rhythm and sight-reading arcade synced with your microphone." },
            { href: "/posture", icon: "camera", title: "Posture Coach", desc: "Local MediaPipe Pose & Hand landmarks — video never leaves your device.", badge: "Beta" },
          ],
        },
        {
          name: "Community",
          items: [
            { href: "/classes", icon: "users", title: "Teacher & Student Classes", desc: "6-char invite codes, assignments, timeline comments, grading 0–100." },
            { href: "/remote-ensemble", icon: "piano", title: "Remote Ensemble", desc: "Record Violin 1/2, Viola, Cello parts, mix with OfflineAudioContext & export WAV." },
            { href: "/challenges", icon: "trophy", title: "Weekly Challenges & Leagues", desc: "Weekly practice goals and XP league honoring anonymous opt-in." },
          ],
        },
        {
          name: "Me",
          items: [
            { href: "/awards", icon: "award", title: "PDF Certificates & QR", desc: "Bilingual A4 certificates with full Vietnamese diacritics and /verify/[code]." },
            { href: "/practice", icon: "mic", title: "AI Teacher Feedback", desc: "Summary JSON only, with explicit consent. Needs API key configuration.", badge: "Coming soon" },
            { href: "/schedule", icon: "bell", title: "Web Push Reminders", desc: "10-minute practice nudges via PWA. Needs VAPID keys & cron.", badge: "Coming soon" },
          ],
        },
      ]
    : [
        {
          name: "Học",
          items: [
            { href: "/giao-trinh", icon: "map", title: "Giáo trình 8 cấp độ", desc: "Lộ trình tuần tự từ tư thế cầm đàn đến Kreutzer, Bach, Mozart, Beethoven." },
            { href: "/sheet", icon: "sheet", title: "Bản nhạc tương tác", desc: "Con trỏ theo nhạc đệm/micro, lặp đoạn A–B, đổi giọng ±12 bán cung, MusicXML riêng tư.", badge: "Beta" },
            { href: "/dashboard", icon: "clock", title: "Bài tập hôm nay (SM-2)", desc: "Buổi tập 15 phút tự sinh kèm biểu đồ Radar kỹ năng." },
          ],
        },
        {
          name: "Luyện tập",
          items: [
            { href: "/len-day-violin", icon: "tuner", title: "Tuner AudioWorklet YIN", desc: "Nhận cao độ chuẩn xác trực tiếp trong trình duyệt." },
            { href: "/intonation", icon: "wave", title: "Âm nền Drone & Cao độ", desc: "So sánh hệ Thuần (Just) và Bình quân (ET), nghe và đo tần số phách." },
            { href: "/ensemble", icon: "piano", title: "Hòa tấu mẫu thu thật", desc: "Tự host FluidR3_GM & vang phòng OpenAIR (không gọi CDN ngoài)." },
            { href: "/hero", icon: "sparkle", title: "Violin Hero", desc: "Luyện nhịp và phản xạ nốt nhạc theo kiểu trò chơi." },
            { href: "/posture", icon: "camera", title: "Huấn luyện tư thế", desc: "MediaPipe Pose & Hand chạy cục bộ — video không rời khỏi máy.", badge: "Beta" },
          ],
        },
        {
          name: "Cộng đồng",
          items: [
            { href: "/classes", icon: "users", title: "Lớp học giáo viên / học viên", desc: "Mã mời 6 ký tự, giao bài, nghe bài nộp, bình luận theo thời điểm, chấm điểm." },
            { href: "/remote-ensemble", icon: "piano", title: "Hòa tấu từ xa", desc: "Thu từng bè Violin 1/2, Viola, Cello, trộn bằng OfflineAudioContext và xuất WAV." },
            { href: "/challenges", icon: "trophy", title: "Thử thách tuần & Giải đấu", desc: "Mục tiêu tuần và giải đấu XP tôn trọng quyền ẩn tên mặc định." },
          ],
        },
        {
          name: "Tôi",
          items: [
            { href: "/awards", icon: "award", title: "Chứng chỉ PDF & QR", desc: "Chứng chỉ A4 song ngữ đủ dấu tiếng Việt kèm trang xác minh /verify/[mã]." },
            { href: "/practice", icon: "mic", title: "Giáo viên AI nhận xét", desc: "Chỉ gửi số liệu JSON tóm tắt sau khi đồng ý. Cần cấu hình ANTHROPIC_API_KEY.", badge: "Sắp ra mắt" },
            { href: "/schedule", icon: "bell", title: "Nhắc lịch tập Web Push", desc: "Thông báo trước 10 phút qua PWA. Cần cấu hình khóa VAPID & cron.", badge: "Sắp ra mắt" },
          ],
        },
      ];

  return (
    <section id="features" className="mx-auto max-w-6xl space-y-12 px-4 py-16 sm:px-8">
      <div className="text-center">
        <h2 className="font-display text-3xl font-bold sm:text-4xl">
          {en ? "Everything a violinist needs" : "Đầy đủ công cụ cho người học violin"}
        </h2>
        <p className="mt-2 text-sm text-muted">
          {en ? "Grouped into 4 clear spaces matching the app menu." : "Tổ chức thành 4 nhóm gọn gàng, khớp đúng thanh menu trong ứng dụng."}
        </p>
      </div>
      <div className="space-y-8">
        {groups.map((g) => (
          <div key={g.name} className="space-y-4">
            <h3 className="text-xs font-semibold tracking-widest text-gold uppercase">{g.name}</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((it) => (
                <Link key={it.title} href={it.href} className="card flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-gold/35">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-gold">
                        <Icon name={it.icon} className="h-5 w-5" />
                      </span>
                      {"badge" in it && it.badge && (
                        <span className="chip !px-2 !py-0.5 text-[10px] text-amber">{it.badge}</span>
                      )}
                    </div>
                    <div className="mt-3 font-semibold text-cream">{it.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{it.desc}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AiTeacherShowcase({ en }: { en: boolean }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
      <div className="card grid items-center gap-8 overflow-hidden p-6 sm:p-10 lg:grid-cols-2">
        <div className="space-y-4">
          <span className="chip text-amber">{en ? "Example · AI Teacher (Coming soon)" : "Ví dụ · Giáo viên AI (Sắp ra mắt)"}</span>
          <h2 className="font-display text-3xl font-bold sm:text-4xl">
            {en ? "Honest feedback on every note you record" : "Phân tích từng nốt nhạc bạn ghi âm"}
          </h2>
          <p className="text-sm leading-relaxed text-cream/85">
            {en
              ? "Audio analysis runs locally in your browser (YIN pitch tracking, onset detection, DTW alignment, vibrato rate & width, scratch ratio). When AI Teacher feedback is enabled, only anonymous summary JSON is sent."
              : "Âm thanh được phân tích ngay trên máy bạn (cao độ YIN, tách nốt, căn chỉnh DTW, tần số/độ rộng vibrato, tỉ lệ rít vĩ). Khi bật Giáo viên AI, chỉ số liệu JSON tóm tắt được gửi đi."}
          </p>
          <p className="text-xs text-teal">
            {en ? "🔒 Audio is uploaded only when you save, submit, or record it for an ensemble. AI Teacher never receives your audio, email, or name." : "🔒 Âm thanh chỉ được tải lên khi bạn lưu, nộp bài hoặc thu hòa tấu. Giáo viên AI không nhận file âm thanh, email hay tên của bạn."}
          </p>
        </div>

        {/* Sample Report Illustration (explicitly labeled Sample / Ví dụ) */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0d0a12] p-5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{en ? "Sample report · D Major Scale" : "Báo cáo ví dụ · Gam Rê trưởng"}</span>
            <span className="text-gold">{en ? "Sample" : "Ví dụ"}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { l: en ? "Pitch" : "Cao độ", v: 88, c: "text-gold" },
              { l: en ? "Rhythm" : "Nhịp", v: 84, c: "text-teal" },
              { l: en ? "Tone" : "Âm sắc", v: 81, c: "text-rose" },
            ].map((s) => (
              <div key={s.l} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className={`font-display text-2xl font-bold ${s.c}`}>{s.v}</div>
                <div className="text-[11px] text-muted">{s.l}</div>
              </div>
            ))}
          </div>
          <svg viewBox="0 0 360 90" className="h-24 w-full" aria-label={en ? "Sample pitch graph" : "Biểu đồ cao độ ví dụ"}>
            <rect x="10" y="60" width="42" height="8" rx="3" fill="#5fb3a144" />
            <rect x="62" y="50" width="42" height="8" rx="3" fill="#5fb3a144" />
            <rect x="114" y="40" width="42" height="8" rx="3" fill="#e2b45b44" />
            <rect x="166" y="34" width="42" height="8" rx="3" fill="#5fb3a144" />
            <rect x="218" y="24" width="42" height="8" rx="3" fill="#ef444444" />
            <rect x="270" y="18" width="42" height="8" rx="3" fill="#5fb3a144" />
            <polyline fill="none" stroke="#e2b45b" strokeWidth="2" points="14,64 52,63 66,54 102,55 118,46 154,48 170,38 206,37 222,31 258,32 274,22 310,21" />
          </svg>
          <p className="rounded-xl border border-gold/20 bg-gold/[0.05] p-3 text-xs leading-relaxed text-cream/85">
            {en
              ? "“Great tone stability on D4 and E4! Watch your C#5 finger spacing (+28 cents high) and try slow 4-beat drones.”"
              : "“Tiếng đàn ở Rê và Mi rất ổn định! Hãy chú ý ngón 2 cao ở nốt Đô# (+28 cent) và tập lại chậm 4 phách với Drone.”"}
          </p>
        </div>
      </div>
    </section>
  );
}

export function CurriculumTimeline({ levels, en }: { levels: Level[]; en: boolean }) {
  return (
    <section id="curriculum" className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {levels.map((l) => (
          <div key={l.id} className="card p-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-2xl font-bold" style={{ color: `color-mix(in srgb, ${l.color} 55%, var(--color-cream))` }}>
                0{l.order}
              </span>
              <span className="chip !px-2 !py-0.5 text-[10px]">
                {l.lessons.length} {en ? "lessons" : "bài"}
              </span>
            </div>
            <h3 className="mt-3 font-display text-lg font-bold">{l.title}</h3>
            <p className="mt-1.5 text-xs text-muted">{l.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function TeachersSection({ en }: { en: boolean }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
      <div className="card grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <span className="chip text-teal">{en ? "For Teachers & Studios" : "Dành cho giáo viên"}</span>
          <h2 className="font-display text-3xl font-bold sm:text-4xl">
            {en ? "Manage violin students in one place" : "Quản lý lớp học violin thật gọn"}
          </h2>
          <ul className="space-y-2 text-sm text-cream/85">
            <li>✓ {en ? "6-character invite codes (teacher-only visibility, rotatable)." : "Mã mời 6 ký tự (chỉ giáo viên xem được, đổi mã bất kỳ lúc nào)."}</li>
            <li>✓ {en ? "Class progress matrix (students × assignments)." : "Bảng tiến độ cả lớp (học viên × bài giao)."}</li>
            <li>✓ {en ? "Listen to recordings with timestamped comments and 0–100 grading." : "Nghe bài nộp, gắn bình luận đúng thời điểm và chấm điểm 0–100."}</li>
          </ul>
          <Link href="/classes" className="btn btn-gold">
            {en ? "Create a free class" : "Tạo lớp miễn phí"}
          </Link>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0d0a12] p-5 text-xs">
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

export function PricingPreview({ en }: { en: boolean }) {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-8">
      <h2 className="font-display text-3xl font-bold sm:text-4xl">
        {en ? "Simple, honest pricing" : "Hoàn toàn miễn phí ngay hôm nay"}
      </h2>
      <p className="mt-2 text-sm text-muted">
        {en ? "Every feature is currently free for all learners. Payment gating is disabled." : "Hiện tại tất cả tính năng đều mở miễn phí cho mọi học viên."}
      </p>
      <div className="mt-8 grid gap-4 text-left sm:grid-cols-2">
        <div className="card p-6">
          <div className="text-xs font-semibold tracking-widest text-teal uppercase">Free</div>
          <div className="mt-1 font-display text-3xl font-bold">0 ₫</div>
          <p className="mt-2 text-xs text-muted">
            {en ? "Core curriculum, AudioWorklet tuner, ensemble play-along, badges, and anonymous leaderboard." : "Giáo trình nền tảng, tuner YIN, hòa tấu mẫu thật, huy hiệu và bảng xếp hạng ẩn danh."}
          </p>
        </div>
        <div className="card border-gold/40 bg-gold/[0.05] p-6">
          <div className="text-xs font-semibold tracking-widest text-gold uppercase">Premium</div>
          <div className="mt-1 font-display text-3xl font-bold">{en ? "Coming soon" : "Sắp ra mắt"}</div>
          <p className="mt-2 text-xs text-muted">
            {en ? "Planned tier for AI feedback, unlimited classes, and certificates (free right now)." : "Gói dự kiến cho Giáo viên AI, lớp học không giới hạn và chứng chỉ (hiện đang mở miễn phí)."}
          </p>
        </div>
      </div>
      <Link href="/pricing" className="btn btn-ghost mt-6 text-sm">
        {en ? "Compare plans" : "Xem chi tiết bảng giá"} →
      </Link>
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
          {en ? "Start free in seconds — save your progress, practice recordings, and certificates." : "Bắt đầu miễn phí chỉ trong vài giây — lưu tiến độ, bản ghi âm và chứng chỉ riêng của bạn."}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/login" className="btn btn-gold">
            {en ? "Start learning free" : "Bắt đầu miễn phí"}
          </Link>
          <HomePwaBtn label={en ? "Install Violit app" : "Cài ứng dụng Violit"} />
        </div>
      </div>
    </section>
  );
}
