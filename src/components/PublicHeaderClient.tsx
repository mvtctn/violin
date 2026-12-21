"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LangToggle, useLang } from "@/lib/i18n-client";
import { ViolitLockup } from "@/components/art/ViolitLogo";

const TXT = {
  vi: {
    nav: "Điều hướng chính",
    features: "Tính năng",
    curriculum: "Lộ trình",
    repertoire: "Kho nhạc",
    faq: "Hỏi đáp",
    pricing: "Bảng giá",
    login: "Đăng nhập",
    cta: "Bắt đầu miễn phí",
    menu: "Mở menu",
  },
  en: {
    nav: "Main navigation",
    features: "Features",
    curriculum: "Curriculum",
    repertoire: "Repertoire",
    faq: "FAQ",
    pricing: "Pricing",
    login: "Sign in",
    cta: "Start free",
    menu: "Toggle menu",
  },
};

export function PublicHeaderClient() {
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
    { href: "/#repertoire", id: "repertoire", label: x.repertoire },
    { href: "/pricing", id: "", label: x.pricing },
    { href: "/#faq", id: "faq", label: x.faq },
  ];

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-xl transition-all duration-200 ${
          scrolled ? "border-white/12 bg-ink/95 py-2 shadow-lg shadow-black/40" : "border-white/5 bg-ink/75 py-3"
        }`}
      >
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-8" aria-label={x.nav}>
          <Link href="/" className="flex items-center">
            <ViolitLockup variant="header" className={scrolled ? "h-9 w-auto transition-all" : "h-10 w-auto transition-all"} />
          </Link>

          <div className="hidden items-center gap-5 text-sm lg:flex">
            {links.map((l) => {
              const isAct = l.id && activeId === l.id;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`transition hover:text-gold ${isAct ? "font-semibold text-gold" : "text-cream/75"}`}
                >
                  {l.label}
                </Link>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 text-sm sm:gap-2">
            <LangToggle compact />
            <Link href="/login" className="hidden whitespace-nowrap px-3 py-1.5 text-cream/85 transition hover:text-cream sm:inline-block">
              {x.login}
            </Link>
            <Link href="/login" className="btn btn-gold whitespace-nowrap !px-3 !py-1.5 text-xs sm:!px-4 sm:!py-2 sm:text-sm">
              <span className="hidden sm:inline">{x.cta}</span>
              <span className="sm:hidden">{lang === "en" ? "Start" : "Bắt đầu"}</span>
            </Link>
            <button
              type="button"
              aria-label={x.menu}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-cream lg:hidden"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </nav>

        {open && (
          <div className="border-t border-white/10 bg-ink/98 px-4 py-3 lg:hidden">
            <div className="mx-auto flex max-w-6xl flex-col gap-1 text-sm">
              {links.map((l) => {
                const isAct = l.id && activeId === l.id;
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={`rounded-xl px-3 py-2 hover:bg-white/5 hover:text-gold ${isAct ? "bg-gold/10 font-semibold text-gold" : "text-cream/85"}`}
                  >
                    {l.label}
                  </Link>
                );
              })}
              <Link href="/login" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2 text-gold hover:bg-white/5 sm:hidden">
                {x.login}
              </Link>
            </div>
          </div>
        )}
      </header>
      <div className="h-[60px] shrink-0" aria-hidden />
    </>
  );
}
