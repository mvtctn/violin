"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { signOutEverywhere } from "@/lib/vibeauth-client";
import { LangToggle, useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

const ITEMS = [
  { href: "/dashboard", key: "nav.dashboard", icon: "home" },
  { href: "/learn", key: "nav.learn", icon: "map" },
  { href: "/ensemble", key: "nav.ensemble", icon: "piano" },
  { href: "/hero", key: "nav.hero", icon: "sparkle" },
  { href: "/practice", key: "nav.practice", icon: "mic" },
  { href: "/tuner", key: "nav.tuner", icon: "tuner" },
  { href: "/schedule", key: "nav.schedule", icon: "calendar" },
  { href: "/awards", key: "nav.awards", icon: "trophy" },
  { href: "/leaderboard", key: "nav.leaderboard", icon: "crown" },
] as const;

export function Nav({ name, xp, streak, rank }: { name: string; xp: number; streak: number; rank: string }) {
  const path = usePathname();
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const [moreOpen, setMoreOpen] = useState(false);
  const active = (h: string) => path === h || path.startsWith(h + "/") || (h === "/learn" && path.startsWith("/test"));
  const primaryMobile = ITEMS.slice(0, 5);
  const extraMobile = ITEMS.slice(5);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/5 bg-ink/70 p-5 backdrop-blur-xl lg:flex">
        <Link href="/dashboard" className="mb-8 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-gold to-wood text-ink shadow-lg shadow-gold/20">
            <Icon name="violin" className="h-5 w-5" />
          </span>
          <span className="font-display text-xl leading-tight font-bold">
            Violin
            <br />
            <span className="text-gradient">Academy</span>
          </span>
        </Link>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {ITEMS.map((it) => (
            <Link key={it.href} href={it.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition ${active(it.href) ? "bg-gold/15 text-gold ring-1 ring-gold/30" : "text-cream/75 hover:bg-white/5 hover:text-cream"}`}>
              <Icon name={it.icon} className="h-5 w-5 shrink-0" />
              {t(it.key)}
            </Link>
          ))}
        </nav>
        <div className="mt-4 flex items-center justify-between px-1">
          <span className="text-xs text-muted">{t("c.lang")}</span>
          <LangToggle compact />
        </div>
        <Link href="/profile" className="card mt-3 block p-4 transition hover:border-gold/30">
          <div className="truncate font-semibold">{name}</div>
          <div className="text-xs text-gold">{rank}</div>
          <div className="mt-2 flex gap-3 text-sm text-muted">
            <span className="inline-flex items-center gap-1">
              <Icon name="star" className="h-3.5 w-3.5 text-gold" /> {xp} XP
            </span>
            <span className="inline-flex items-center gap-1">
              <Icon name="flame" className="h-3.5 w-3.5 text-amber" /> {streak}
            </span>
          </div>
        </Link>
        <button
          onClick={async () => {
            await signOutEverywhere();
            router.replace("/login?logged_out=1");
          }}
          className="mt-3 text-sm text-muted hover:text-cream"
        >
          {t("nav.logout")}
        </button>
      </aside>

      {/* Mobile & Tablet Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/5 bg-ink/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2 font-display text-lg font-bold">
          <Icon name="violin" className="h-5 w-5 text-gold" />
          <span>
            Violin <span className="text-gradient">Academy</span>
          </span>
        </Link>
        <div className="flex items-center gap-2.5 text-sm">
          <LangToggle compact />
          <Link href="/awards" aria-label={t("nav.awards")} className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <Icon name="star" className="h-3.5 w-3.5 text-gold" /> {xp}
            </span>
            <span className="inline-flex items-center gap-1">
              <Icon name="flame" className="h-3.5 w-3.5 text-amber" /> {streak}
            </span>
          </Link>
          <Link href="/profile" aria-label={t("nav.profile")} className="grid h-8 w-8 place-items-center rounded-full bg-gold/20 font-bold text-gold">
            {name.slice(0, 1).toUpperCase()}
          </Link>
        </div>
      </header>

      {/* Mobile & Tablet "More" Sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden" onClick={() => setMoreOpen(false)}>
          <div className="fixed inset-x-0 bottom-16 mx-auto max-w-lg rounded-t-3xl border border-white/10 bg-[#17111d] p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {extraMobile.map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  onClick={() => setMoreOpen(false)}
                  className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-sm font-medium transition ${active(it.href) ? "bg-gold/15 text-gold ring-1 ring-gold/30" : "bg-white/5 text-cream/85 hover:bg-white/10"}`}
                >
                  <Icon name={it.icon} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t(it.key)}</span>
                </Link>
              ))}
              <Link
                href="/profile"
                onClick={() => setMoreOpen(false)}
                className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-sm font-medium transition ${active("/profile") ? "bg-gold/15 text-gold ring-1 ring-gold/30" : "bg-white/5 text-cream/85 hover:bg-white/10"}`}
              >
                <Icon name="user" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t("nav.profile")}</span>
              </Link>
              <button
                type="button"
                onClick={async () => {
                  setMoreOpen(false);
                  await signOutEverywhere();
                  router.replace("/login?logged_out=1");
                }}
                className="flex items-center gap-2.5 rounded-2xl bg-red-500/10 px-3.5 py-3 text-sm font-medium text-red-200 hover:bg-red-500/20"
              >
                <Icon name="lock" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t("nav.logout")}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile & Tablet Bottom Bar with safe-area padding */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-white/10 bg-ink/95 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden">
        {primaryMobile.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            onClick={() => setMoreOpen(false)}
            className={`flex min-w-[52px] flex-col items-center gap-0.5 py-0.5 text-[10px] ${active(it.href) ? "text-gold" : "text-muted"}`}
          >
            <Icon name={it.icon} className="h-5 w-5" />
            <span className="truncate">{t(it.key)}</span>
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          className={`flex min-w-[52px] flex-col items-center gap-0.5 py-0.5 text-[10px] ${moreOpen || extraMobile.some((it) => active(it.href)) ? "text-gold" : "text-muted"}`}
        >
          <Icon name="columns" className="h-5 w-5" />
          <span>{lang === "en" ? "More" : "Thêm"}</span>
        </button>
      </nav>
    </>
  );
}
