import Link from "next/link";
import { getLang } from "@/i18n/server";
import { displayName, getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { LangToggle } from "@/lib/i18n-client";
import { ThemeToggle } from "@/lib/theme-client";
import { ThemedViolitLockup } from "@/components/art/ThemedLogo";
import { siteBanners } from "@/lib/notices";
import { AnalyticsSettingsButton } from "./analytics/Analytics";
import { gaId } from "./analytics/AnalyticsGate";
import { NoticeBar } from "./NoticeBar";
import { PublicHeaderClient } from "./PublicHeaderClient";

/** Nguồn và giấy phép từng bài. Giấy phép CC BY đòi người dùng xem được. */
const MUSIC_SOURCES = "https://github.com/mvtctn/violin/blob/main/THIRD_PARTY.md";

const TXT = {
  vi: {
    about: "Học violin online miễn phí, song ngữ Việt – Anh, kết hợp âm thanh mẫu thật, công cụ luyện cao độ và kho bản nhạc hòa tấu.",
    learn: "Khám phá",
    c6: "Giáo trình 8 cấp độ",
    sheets: "Kho bản nhạc & Sheet Violin",
    listen: "Nghe toàn bộ kho nhạc",
    tg: "Tuner & hướng dẫn lên dây",
    metronome: "Máy đếm nhịp online",
    scales: "Âm giai & thế tay violin",
    app: "Tải ứng dụng Android, iPhone",
    privacy: "Quyền riêng tư",
    terms: "Điều khoản sử dụng",
    remove: "Xóa tài khoản",
    sources: "Nguồn bản nhạc và giấy phép",
    login: "Đăng ký / Đăng nhập",
    legal: "Nhạc phẩm sử dụng đều là giai điệu dân gian và cổ điển thuộc phạm vi công cộng. Nguồn âm thanh: VSCO-2-CE (CC0), Salamander Grand Piano – Alexander Holm (CC-BY 3.0), FluidR3_GM (MIT), OpenAIR IRs (CC-BY). Font chữ: Be Vietnam Pro & Playfair Display (SIL OFL).",
  },
  en: {
    about: "Free bilingual online violin learning with real recorded instruments, intonation tools, and a play-along library.",
    learn: "Explore",
    c6: "8-level curriculum",
    sheets: "Violin sheet music library",
    listen: "Listen to the whole library",
    tg: "Tuner & tuning guide",
    metronome: "Online violin metronome",
    scales: "Scales & fingerboard chart",
    app: "Get the Android or iPhone app",
    privacy: "Privacy policy",
    terms: "Terms of use",
    remove: "Delete account",
    sources: "Music sources and licences",
    login: "Sign up / Sign in",
    legal: "All pieces used are public-domain folk and classical melodies. Audio credits: VSCO-2-CE (CC0), Salamander Grand Piano – Alexander Holm (CC-BY 3.0), FluidR3_GM (MIT), OpenAIR IRs (CC-BY). Fonts: Be Vietnam Pro & Playfair Display (SIL OFL).",
  },
};

export async function PublicHeader({ variant = "classic" }: { variant?: "classic" | "violet" } = {}) {
  const [session, lang] = await Promise.all([getCurrentUser().catch(() => null), getLang()]);
  const banners = await siteBanners(lang === "en");
  let headerUser: { name: string } | null = null;
  if (session) {
    const [prof] = await sql()<{ display_name: string | null }[]>`
      SELECT display_name FROM profiles WHERE user_id = ${session.id} LIMIT 1`.catch(() => []);
    headerUser = { name: displayName(session, prof?.display_name) };
  }
  return (
    <>
      <PublicHeaderClient user={headerUser} variant={variant} />
      <NoticeBar items={banners} floating />
    </>
  );
}

export async function PublicFooter() {
  const x = TXT[await getLang()];
  return (
    <footer className="mt-20 border-t border-white/5 bg-black/20">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 text-sm sm:grid-cols-3 sm:px-8">
        <div>
          <ThemedViolitLockup variant="horizontal" className="h-12 w-auto" />
          <p className="mt-3 text-muted">{x.about}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <LangToggle />
            <ThemeToggle />
          </div>
        </div>
        <div>
          <div className="mb-3 font-semibold text-cream">{x.learn}</div>
          <ul className="text-muted md:space-y-2">
            <li>
              <Link href="/giao-trinh" className="inline-flex min-h-10 items-center hover:text-gold md:min-h-0">
                {x.c6}
              </Link>
            </li>
            <li>
              <Link href="/ban-nhac" className="inline-flex min-h-10 items-center hover:text-gold md:min-h-0">
                {x.sheets}
              </Link>
            </li>
            <li>
              <Link href="/nghe-nhac" className="inline-flex min-h-10 items-center hover:text-gold md:min-h-0">
                {x.listen}
              </Link>
            </li>
            <li>
              <Link href="/len-day-violin" className="inline-flex min-h-10 items-center hover:text-gold md:min-h-0">
                {x.tg}
              </Link>
            </li>
            <li>
              <Link href="/metronome" className="inline-flex min-h-10 items-center hover:text-gold md:min-h-0">
                {x.metronome}
              </Link>
            </li>
            <li>
              <Link href="/am-giai-violin" className="inline-flex min-h-10 items-center hover:text-gold md:min-h-0">
                {x.scales}
              </Link>
            </li>
            <li>
              <Link href="/tai-app" className="inline-flex min-h-10 items-center hover:text-gold md:min-h-0">
                {x.app}
              </Link>
            </li>
            <li>
              <Link href="/login" className="inline-flex min-h-10 items-center hover:text-gold md:min-h-0">
                {x.login}
              </Link>
            </li>
          </ul>
        </div>
        <div className="text-xs leading-relaxed text-muted">
          {x.legal}
          <div className="mt-3 text-sm text-cream/70">© {new Date().getFullYear()} Violit</div>
          <Link href="/quyen-rieng-tu" className="mr-4 inline-flex min-h-10 items-center text-sm underline hover:text-gold">
            {x.privacy}
          </Link>
          <Link href="/dieu-khoan" className="mr-4 inline-flex min-h-10 items-center text-sm underline hover:text-gold">
            {x.terms}
          </Link>
          <Link href="/xoa-tai-khoan" className="mr-4 inline-flex min-h-10 items-center text-sm underline hover:text-gold">
            {x.remove}
          </Link>
          <a href={MUSIC_SOURCES} target="_blank" rel="noopener" className="mr-4 inline-flex min-h-10 items-center text-sm underline hover:text-gold">
            {x.sources}
          </a>
          {gaId() && <AnalyticsSettingsButton className="mt-2 text-sm underline hover:text-gold" />}
        </div>
      </div>
    </footer>
  );
}
