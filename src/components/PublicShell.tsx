import Link from "next/link";
import { getLang } from "@/i18n/server";
import { LangToggle } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

const TXT = {
  vi: { nav: "Điều hướng chính", course: "Giáo trình", tuner: "Tuner lên dây", cta: "Học miễn phí", about: "Học violin online miễn phí cho người mới bắt đầu, song ngữ Việt – Anh.", learn: "Học", c6: "Giáo trình 8 cấp độ", tg: "Tuner & hướng dẫn lên dây", login: "Đăng ký / Đăng nhập", legal: "Nhạc phẩm sử dụng đều là giai điệu dân gian và cổ điển thuộc phạm vi công cộng. Âm thanh được tổng hợp trực tiếp trong trình duyệt." },
  en: { nav: "Main navigation", course: "Curriculum", tuner: "Violin tuner", cta: "Start free", about: "Free online violin lessons for complete beginners, in English and Vietnamese.", learn: "Learn", c6: "8-level curriculum", tg: "Tuner & tuning guide", login: "Sign up / Sign in", legal: "All pieces used are public-domain folk and classical melodies. Sound is synthesised live in your browser." },
};

export async function PublicHeader() {
  const x = TXT[await getLang()];
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-ink/70 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-8" aria-label={x.nav}>
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-gold to-wood text-ink">
            <Icon name="violin" className="h-5 w-5" />
          </span>
          <span className="hidden min-[380px]:inline">
            Violin <span className="text-gradient">Academy</span>
          </span>
        </Link>
        <div className="flex items-center gap-2 text-sm sm:gap-4">
          <Link href="/giao-trinh" className="hidden px-2 py-1 text-cream/80 hover:text-cream md:block">
            {x.course}
          </Link>
          <Link href="/len-day-violin" className="hidden px-2 py-1 text-cream/80 hover:text-cream md:block">
            {x.tuner}
          </Link>
          <LangToggle compact />
          <Link href="/login" className="btn btn-gold !px-4 !py-2">
            {x.cta}
          </Link>
        </div>
      </nav>
    </header>
  );
}

export async function PublicFooter() {
  const x = TXT[await getLang()];
  return (
    <footer className="mt-20 border-t border-white/5">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-3 sm:px-8">
        <div>
          <div className="font-display text-lg font-bold">
            Violin <span className="text-gradient">Academy</span>
          </div>
          <p className="mt-2 text-muted">{x.about}</p>
          <LangToggle className="mt-3" />
        </div>
        <div>
          <div className="mb-2 font-semibold">{x.learn}</div>
          <ul className="space-y-1 text-muted">
            <li>
              <Link href="/giao-trinh" className="hover:text-cream">
                {x.c6}
              </Link>
            </li>
            <li>
              <Link href="/len-day-violin" className="hover:text-cream">
                {x.tg}
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-cream">
                {x.login}
              </Link>
            </li>
          </ul>
        </div>
        <div className="text-muted">
          {x.legal}
          <div className="mt-2">© {new Date().getFullYear()} Violin Academy</div>
        </div>
      </div>
    </footer>
  );
}
