"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { signOutEverywhere } from "@/lib/vibeauth-client";
import { LangToggle, useLang, useT } from "@/lib/i18n-client";
import { ThemeToggle } from "@/lib/theme-client";
import { Icon } from "@/components/art/Icons";
import { ThemedViolitLockup, ThemedViolitMark } from "@/components/art/ThemedLogo";
import { HeaderTimerPill } from "@/components/practice/HeaderTimerPill";

type NavItem = { href: string; key: string; icon: string };
const GROUPS: { labelKey: string; items: NavItem[] }[] = [
  {
    labelKey: "nav.g.learn",
    items: [
      { href: "/dashboard", key: "nav.dashboard", icon: "home" },
      { href: "/learn", key: "nav.learn", icon: "map" },
      { href: "/sheet", key: "nav.sheet", icon: "sheet" },
    ],
  },
  {
    labelKey: "nav.g.practice",
    items: [
      { href: "/practice", key: "nav.practice", icon: "mic" },
      { href: "/practice/techniques", key: "nav.techniques", icon: "bow" },
      { href: "/intonation", key: "nav.intonation", icon: "wave" },
      { href: "/posture", key: "nav.posture", icon: "camera" },
      { href: "/ensemble", key: "nav.ensemble", icon: "piano" },
      { href: "/hero", key: "nav.hero", icon: "sparkle" },
      { href: "/tuner", key: "nav.tuner", icon: "tuner" },
    ],
  },
  {
    labelKey: "nav.g.community",
    items: [
      { href: "/classes", key: "nav.classes", icon: "users" },
      { href: "/remote-ensemble", key: "nav.remote", icon: "piano" },
      { href: "/challenges", key: "nav.challenges", icon: "trophy" },
      { href: "/leaderboard", key: "nav.leaderboard", icon: "crown" },
    ],
  },
  {
    labelKey: "nav.g.me",
    items: [
      { href: "/schedule", key: "nav.schedule", icon: "calendar" },
      { href: "/awards", key: "nav.awards", icon: "award" },
    ],
  },
];

const ALL_ITEMS: NavItem[] = GROUPS.flatMap((g) => g.items);

export function Nav({
  name,
  xp,
  streak,
  rank,
  canTeach = false,
  teacherStatus = "none",
  avatarData = null,
  pendingGrades = 0,
}: {
  name: string;
  xp: number;
  streak: number;
  rank: string;
  canTeach?: boolean;
  teacherStatus?: string;
  avatarData?: string | null;
  pendingGrades?: number;
}) {
  const path = usePathname();
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const [moreOpen, setMoreOpen] = useState(false);
  const active = (h: string) => path === h || path.startsWith(h + "/") || (h === "/learn" && path.startsWith("/test"));
  const primaryMobile = [ALL_ITEMS[0], ALL_ITEMS[1], ALL_ITEMS[3], ALL_ITEMS[6], ALL_ITEMS[8]];
  const extraMobile = ALL_ITEMS.filter((it) => !primaryMobile.some((p) => p.href === it.href));

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/5 bg-ink/70 p-4 backdrop-blur-xl lg:flex">
        <Link href="/dashboard" className="mb-5 flex items-center px-1">
          <ThemedViolitLockup variant="header" className="h-10 w-auto" />
        </Link>
        <nav className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
          {canTeach && (
            <div className="space-y-0.5">
              <div className="px-3 pb-1 text-[10px] font-semibold tracking-widest text-[#CFA55B] uppercase">{t("nav.g.teach")}</div>
              <Link
                href="/teach"
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
                  active("/teach") ? "bg-[#CFA55B]/20 text-[#CFA55B] ring-1 ring-[#CFA55B]/40" : "text-cream/85 hover:bg-white/5"
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon name="users" className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t("nav.teach")}</span>
                </span>
                {pendingGrades > 0 && (
                  <span className="rounded-full bg-[#C55D8A] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {pendingGrades}
                  </span>
                )}
              </Link>
            </div>
          )}
          {GROUPS.map((g) => (
            <div key={g.labelKey} className="space-y-0.5">
              <div className="px-3 pb-1 text-[10px] font-semibold tracking-widest text-muted/80 uppercase">{t(g.labelKey)}</div>
              {g.items.map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                    active(it.href) ? "bg-gold/15 text-gold ring-1 ring-gold/30" : "text-cream/75 hover:bg-white/5 hover:text-cream"
                  }`}
                >
                  <Icon name={it.icon} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t(it.key)}</span>
                </Link>
              ))}
              {g.labelKey === "nav.g.me" && !canTeach && (
                <Link
                  href="/teach/apply"
                  className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
                    active("/teach") ? "bg-gold/15 text-gold ring-1 ring-gold/30" : "text-cream/75 hover:bg-white/5 hover:text-cream"
                  }`}
                >
                  <span className="flex items-center gap-3 truncate">
                    <Icon name="users" className="h-4 w-4 shrink-0" />
                    <span className="truncate">{lang === "en" ? "Apply to teach" : "Đăng ký giáo viên"}</span>
                  </span>
                  {teacherStatus === "pending" && (
                    <span className="rounded-full bg-[#CFA55B]/25 px-1.5 py-0.5 text-[9px] font-bold text-[#EED9A4]">
                      {lang === "en" ? "Pending" : "Chờ"}
                    </span>
                  )}
                </Link>
              )}
            </div>
          ))}
        </nav>
        <div className="mt-3 flex items-center justify-between gap-2 px-1">
          <HeaderTimerPill />
          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle compact />
            <LangToggle compact />
          </div>
        </div>
        <Link href="/profile" className="card mt-2.5 flex items-center gap-3 p-3 transition hover:border-gold/30">
          <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-[#CFA55B]/50 bg-[#171020]">
            {avatarData ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarData} alt={name} className="h-full w-full object-cover" />
            ) : (
              <span className="text-xs font-bold text-[#CFA55B]">{name.slice(0, 1).toUpperCase()}</span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold">{name}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-[#CFA55B]/20 px-1.5 py-0.2 text-[9px] font-bold text-[#EED9A4]">
                {canTeach ? t("nav.roleTeacher") : t("nav.roleStudent")}
              </span>
              <span className="truncate text-[11px] text-gold">{rank}</span>
            </div>
            <div className="mt-1 flex gap-3 text-[11px] text-muted tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Icon name="star" className="h-3 w-3 text-gold" /> {xp} XP
              </span>
              <span className="inline-flex items-center gap-1">
                <Icon name="flame" className="h-3 w-3 text-amber" /> {streak}
              </span>
            </div>
          </div>
        </Link>
        <button
          onClick={async () => {
            await signOutEverywhere();
            router.replace("/login?logged_out=1");
          }}
          className="mt-2.5 text-xs text-muted hover:text-cream"
        >
          {t("nav.logout")}
        </button>
      </aside>

      {/* Mobile & Tablet Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/5 bg-ink/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Link href="/dashboard" className="flex items-center">
          <ThemedViolitMark className="h-9 w-9" />
        </Link>
        <div className="flex items-center gap-2 text-sm">
          <HeaderTimerPill />
          <ThemeToggle compact />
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
          <div className="fixed inset-x-0 bottom-16 mx-auto max-h-[70vh] max-w-lg overflow-y-auto rounded-t-3xl border border-white/10 bg-[#17111d] p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {extraMobile.map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  onClick={() => setMoreOpen(false)}
                  className={`flex items-center gap-2 rounded-2xl border p-3 text-xs font-medium transition ${
                    active(it.href) ? "border-gold/40 bg-gold/15 text-gold" : "border-white/10 bg-white/[0.03] text-cream/85 hover:bg-white/10"
                  }`}
                >
                  <Icon name={it.icon} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t(it.key)}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-white/10 bg-ink/90 backdrop-blur-xl lg:hidden">
        {primaryMobile.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            className={`flex flex-col items-center gap-0.5 py-2 text-[10px] transition ${active(it.href) ? "text-gold" : "text-muted"}`}
          >
            <Icon name={it.icon} className="h-5 w-5" />
            <span className="max-w-[54px] truncate">{t(it.key)}</span>
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          className={`flex flex-col items-center gap-0.5 py-2 text-[10px] transition ${moreOpen ? "text-gold" : "text-muted"}`}
        >
          <Icon name="more" className="h-5 w-5" />
          <span>{lang === "en" ? "More" : "Thêm"}</span>
        </button>
      </nav>
    </>
  );
}
