"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LangToggle, useLang } from "@/lib/i18n-client";
import { ThemeToggle, useTheme } from "@/lib/theme-client";
import { ThemedViolitLockup, ThemedViolitMark } from "@/components/art/ThemedLogo";

const TXT = {
  vi: {
    nav: "Điều hướng chính",
    features: "Tính năng",
    curriculum: "Lộ trình",
    repertoire: "Kho nhạc",
    faq: "Hỏi đáp",
    app: "Tải ứng dụng",
    login: "Đăng nhập",
    cta: "Bắt đầu miễn phí",
    dashboard: "Vào học",
    menu: "Mở menu",
  },
  en: {
    nav: "Main navigation",
    features: "Features",
    curriculum: "Curriculum",
    repertoire: "Repertoire",
    faq: "FAQ",
    app: "Get the app",
    login: "Sign in",
    cta: "Start free",
    dashboard: "Dashboard",
    menu: "Toggle menu",
  },
};

export function PublicHeaderClient({ user = null, variant = "classic" }: { user?: { name: string } | null; variant?: "classic" | "violet" }) {
  const isViolet = variant === "violet";
  const isLight = useTheme().theme === "light";
  const lang = useLang();
  const x = TXT[lang];
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    const ids = ["features", "curriculum", "repertoire", "faq"];
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      let current = "";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) {
          current = id;
        }
      }
      setActiveId(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: "/#features", id: "features", label: x.features },
    { href: "/#curriculum", id: "curriculum", label: x.curriculum },
    // Ai cũng nghe được; người đã đăng nhập được chuyển sang Phòng hòa tấu
    { href: "/nghe-nhac", id: "repertoire", label: x.repertoire },
    { href: "/#faq", id: "faq", label: x.faq },
  ];

  return (
    <>
      <header
        className={`px-safe fixed inset-x-0 top-(--sat) z-50 border-b backdrop-blur-xl transition-[background-color,border-color,box-shadow,padding] duration-200 ${
          isViolet
            ? isLight
              ? scrolled
                ? "border-black/10 bg-[#FAF6EE]/95 py-2.5 shadow-md"
                : "border-black/8 bg-[#FAF6EE]/80 py-3"
              : scrolled
                ? "border-white/15 bg-[#05030b]/85 py-2.5 shadow-lg shadow-black/50"
                : "border-white/10 bg-white/[0.06] py-3"
            : scrolled
              ? "border-white/12 bg-ink/95 py-2 shadow-lg shadow-black/40"
              : "border-white/5 bg-ink/75 py-3"
        }`}
      >
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-8" aria-label={x.nav}>
          <Link href="/" aria-label="Violit" className="flex min-h-10 min-w-10 shrink-0 items-center">
            <span className="inline-flex sm:hidden">
              <ThemedViolitMark className="h-8 w-8" />
            </span>
            <span className="hidden sm:inline-flex">
              <ThemedViolitLockup variant="header" className={`w-auto transition-all ${scrolled ? "h-9" : "h-10"}`} />
            </span>
          </Link>

          <div
            className={`hidden items-center gap-5 text-sm lg:flex ${
              isViolet
                ? "rounded-[18px] border border-white/18 bg-white/10 px-5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl"
                : ""
            }`}
          >
            {links.map((l) => {
              const isAct = l.id && activeId === l.id;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`transition ${
                    isViolet
                      ? isAct
                        ? isLight
                          ? "font-semibold text-[#6D28D9]"
                          : "font-semibold text-[#bb9afc]"
                        : isLight
                          ? "text-[#1F1727]/85 hover:text-[#6D28D9]"
                          : "text-cream/85 hover:text-[#bb9afc]"
                      : isAct
                        ? "font-semibold text-gold"
                        : "text-cream/75 hover:text-gold"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 text-sm sm:gap-2">
            <ThemeToggle compact className="max-[359px]:hidden" />
            <LangToggle compact />
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  aria-label={`${user.name} · ${x.dashboard}`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold transition hover:bg-gold/20 sm:text-sm"
                >
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold text-[10px] font-bold text-ink">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[110px] truncate min-[360px]:inline sm:max-w-[160px]">{user.name}</span>
                </Link>
                <Link href="/dashboard" className="btn btn-gold hidden whitespace-nowrap !px-3.5 !py-1.5 text-xs sm:inline-flex sm:text-sm">
                  {x.dashboard} →
                </Link>
              </>
            ) : (
              <>
                <Link href="/login" className="hidden whitespace-nowrap px-3 py-1.5 text-cream/85 transition hover:text-cream sm:inline-block">
                  {x.login}
                </Link>
                <Link
                  href="/login"
                  className={
                    isViolet
                      ? "violet-cta-white inline-flex min-h-10 items-center whitespace-nowrap px-3.5 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm"
                      : "btn btn-gold whitespace-nowrap !px-3 !py-1.5 text-xs sm:!px-4 sm:!py-2 sm:text-sm"
                  }
                >
                  <span className={`hidden sm:inline ${isViolet ? "violet-cta-gradient" : ""}`}>{x.cta}</span>
                  <span className={`sm:hidden ${isViolet ? "violet-cta-gradient" : ""}`}>{lang === "en" ? "Start" : "Bắt đầu"}</span>
                </Link>
              </>
            )}
            <button
              type="button"
              aria-label={x.menu}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-white/5 text-cream lg:hidden"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </nav>

        {open && (
          <div className="max-h-[calc(100dvh-4rem-var(--sat))] overflow-y-auto overscroll-contain border-t border-white/10 bg-ink/98 px-4 py-3 lg:hidden">
            <div className="mx-auto flex max-w-6xl flex-col gap-1 text-sm">
              {links.map((l) => {
                const isAct = l.id && activeId === l.id;
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={`rounded-xl px-3 py-3 hover:bg-white/5 hover:text-gold ${isAct ? "bg-gold/10 font-semibold text-gold" : "text-cream/85"}`}
                  >
                    {l.label}
                  </Link>
                );
              })}
              <Link href="/tai-app" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 text-cream/85 hover:bg-white/5 hover:text-gold">
                {x.app}
              </Link>
              <Link href={user ? "/dashboard" : "/login"} onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 text-gold hover:bg-white/5 sm:hidden">
                {user ? `${user.name} · ${x.dashboard}` : x.login}
              </Link>
            </div>
          </div>
        )}
      </header>
      <div className="h-[70px] shrink-0 lg:h-[60px]" aria-hidden />
    </>
  );
}
