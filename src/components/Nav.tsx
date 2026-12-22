"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
      { href: "/practice", key: "nav.practice", icon: "mic" },
      { href: "/ensemble", key: "nav.ensemble", icon: "piano" },
      { href: "/tuner", key: "nav.tuner", icon: "tuner" },
    ],
  },
  {
    labelKey: "nav.g.practice",
    items: [
      { href: "/sheet", key: "nav.sheet", icon: "sheet" },
      { href: "/practice/techniques", key: "nav.techniques", icon: "bow" },
      { href: "/intonation", key: "nav.intonation", icon: "wave" },
      { href: "/posture", key: "nav.posture", icon: "camera" },
      { href: "/hero", key: "nav.hero", icon: "sparkle" },
      { href: "/arrange", key: "nav.arrange", icon: "note" },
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
];

const EXTRA_USER_ITEMS: NavItem[] = [
  { href: "/schedule", key: "nav.schedule", icon: "calendar" },
  { href: "/awards", key: "nav.awards", icon: "award" },
];

const ALL_ITEMS: NavItem[] = [...GROUPS.flatMap((g) => g.items), ...EXTRA_USER_ITEMS];

export function Nav({
  name,
  xp,
  streak,
  rank,
  canTeach = false,
  teacherStatus = "none",
  avatarData = null,
  pendingGrades = 0,
  hiddenLinks = [],
}: {
  name: string;
  xp: number;
  streak: number;
  rank: string;
  canTeach?: boolean;
  teacherStatus?: string;
  avatarData?: string | null;
  pendingGrades?: number;
  /** Liên kết của tính năng đang bị quản trị viên tắt. */
  hiddenLinks?: string[];
}) {
  const path = usePathname();
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const en = lang === "en";
  const [moreOpen, setMoreOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const desktopMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = desktopMenuRef.current?.contains(target);
      const inMobile = mobileMenuRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setUserMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const active = (h: string) => path === h || path.startsWith(h + "/") || (h === "/learn" && path.startsWith("/test"));
  const primaryMobile = ["/dashboard", "/learn", "/practice", "/ensemble", "/classes"].map((h) => ALL_ITEMS.find((it) => it.href === h)!).filter((it) => !hiddenLinks.includes(it.href));
  const teachHref = canTeach ? "/teach" : "/teach/apply";
  const showTeach = !hiddenLinks.includes(teachHref) || (!canTeach && teacherStatus !== "none");
  const extraMobile = ALL_ITEMS.filter((it) => !hiddenLinks.includes(it.href) && !primaryMobile.some((p) => p.href === it.href));

  async function handleSignOut() {
    setUserMenuOpen(false);
    await signOutEverywhere();
    router.replace("/login?logged_out=1");
  }

  const UserDropdown = () => (
    <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-white/15 bg-[#171020] p-2 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-[#CFA55B]/50 bg-[#2A1B37]">
          {avatarData ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarData} alt={name} className="h-full w-full object-cover" />
          ) : (
            <span className="text-xs font-bold text-[#CFA55B]">{name.slice(0, 1).toUpperCase()}</span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-cream">{name}</div>
          <div className="flex items-center gap-1.5">
            <span className="rounded bg-[#CFA55B]/20 px-1.5 py-0.2 text-[9px] font-bold text-[#EED9A4]">
              {canTeach ? t("nav.roleTeacher") : t("nav.roleStudent")}
            </span>
            <span className="truncate text-[11px] text-gold">{rank}</span>
          </div>
        </div>
      </div>

      <div className="mt-1.5 space-y-0.5 text-sm">
        <Link
          href="/profile"
          onClick={() => setUserMenuOpen(false)}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-cream/85 transition hover:bg-white/5 hover:text-gold"
        >
          <Icon name="users" className="h-4 w-4 text-gold" />
          <span>{t("nav.profile")}</span>
        </Link>
        <Link
          href="/schedule"
          onClick={() => setUserMenuOpen(false)}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-cream/85 transition hover:bg-white/5 hover:text-gold"
        >
          <Icon name="calendar" className="h-4 w-4 text-teal" />
          <span>{t("nav.schedule")}</span>
        </Link>
        <Link
          href="/awards"
          onClick={() => setUserMenuOpen(false)}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-cream/85 transition hover:bg-white/5 hover:text-gold"
        >
          <Icon name="award" className="h-4 w-4 text-gold" />
          <span>{t("nav.awards")}</span>
        </Link>
        {showTeach && <Link
          href={teachHref}
          onClick={() => setUserMenuOpen(false)}
          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-cream/85 transition hover:bg-white/5 hover:text-gold"
        >
          <span className="flex items-center gap-2.5">
            <Icon name="bow" className="h-4 w-4 text-gold" />
            <span>{canTeach ? t("nav.teach") : en ? "Apply to teach" : "Đăng ký giáo viên"}</span>
          </span>
          {canTeach && pendingGrades > 0 && (
            <span className="rounded-full bg-[#C55D8A] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
              {pendingGrades}
            </span>
          )}
          {!canTeach && teacherStatus === "pending" && (
            <span className="rounded-full bg-[#CFA55B]/25 px-1.5 py-0.5 text-[9px] font-bold text-[#EED9A4]">
              {en ? "Pending" : "Chờ"}
            </span>
          )}
        </Link>}
      </div>

      <div className="mt-1.5 border-t border-white/10 pt-1.5">
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-red-300 transition hover:bg-white/5"
        >
          <span>{t("nav.logout")}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Compact Sidebar (no vertical scrollbar on standard screens) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-ink/80 px-3.5 py-4 backdrop-blur-xl xl:flex">
        <Link href="/dashboard" className="mb-4 flex items-center px-1.5">
          <ThemedViolitLockup variant="header" className="h-9 w-auto" />
        </Link>

        <nav className="flex flex-1 flex-col gap-3">
          {canTeach && showTeach && (
            <Link
              href="/teach"
              className={`flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[13px] font-semibold transition ${
                active("/teach") ? "bg-[#CFA55B]/20 text-[#CFA55B] ring-1 ring-[#CFA55B]/40" : "border border-gold/25 bg-gold/5 text-gold hover:bg-gold/15"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon name="users" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t("nav.teach")}</span>
              </span>
              {pendingGrades > 0 && (
                <span className="rounded-full bg-[#C55D8A] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {pendingGrades}
                </span>
              )}
            </Link>
          )}

          {GROUPS.map((g) => (
            <div key={g.labelKey} className="space-y-0.5">
              <div className="px-2.5 pb-0.5 text-[10px] font-semibold tracking-widest text-muted/80 uppercase">
                {t(g.labelKey)}
              </div>
              {g.items.filter((it) => !hiddenLinks.includes(it.href)).map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  className={`flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] font-medium transition ${
                    active(it.href) ? "bg-gold/15 text-gold ring-1 ring-gold/30" : "text-cream/80 hover:bg-white/5 hover:text-cream"
                  }`}
                >
                  <Icon name={it.icon} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t(it.key)}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>

        {!canTeach && showTeach && (
          <Link
            href="/teach/apply"
            className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-cream/80 transition hover:border-gold/40 hover:text-gold"
          >
            <span className="flex items-center gap-2 truncate">
              <Icon name="users" className="h-3.5 w-3.5 shrink-0 text-gold" />
              <span className="truncate">{en ? "Apply to teach" : "Đăng ký giáo viên"}</span>
            </span>
            {teacherStatus === "pending" && (
              <span className="rounded-full bg-[#CFA55B]/25 px-1.5 py-0.5 text-[9px] font-bold text-[#EED9A4]">
                {en ? "Pending" : "Chờ"}
              </span>
            )}
          </Link>
        )}
      </aside>

      {/* Desktop Top Header (User menu + stats + theme/lang controls) */}
      <header className="sticky top-0 z-30 hidden h-14 items-center justify-between border-b border-white/10 bg-ink/85 px-6 backdrop-blur-xl xl:flex">
        <div className="flex items-center gap-3">
          <HeaderTimerPill />
          <Link href="/schedule" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-cream/80 transition hover:border-gold/40 hover:text-gold">
            <Icon name="calendar" className="h-3.5 w-3.5 text-teal" />
            <span>{t("nav.schedule")}</span>
          </Link>
        </div>

        <div className="flex items-center gap-2.5" ref={desktopMenuRef}>
          <Link
            href="/awards"
            className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold tabular-nums transition hover:border-gold/40"
          >
            <span className="inline-flex items-center gap-1 text-gold">
              <Icon name="star" className="h-3.5 w-3.5" /> {xp} XP
            </span>
            <span className="inline-flex items-center gap-1 text-amber">
              <Icon name="flame" className="h-3.5 w-3.5" /> {streak}
            </span>
          </Link>

          <ThemeToggle compact />
          <LangToggle compact />

          <div className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((v) => !v)}
              aria-expanded={userMenuOpen}
              className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 py-1 pr-3 pl-1.5 text-xs font-semibold text-cream transition hover:border-gold/60 hover:bg-gold/15"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-full bg-gold text-[11px] font-bold text-ink">
                {avatarData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarData} alt={name} className="h-full w-full object-cover" />
                ) : (
                  name.slice(0, 1).toUpperCase()
                )}
              </span>
              <span className="max-w-[140px] truncate">{name}</span>
              <span className="text-[10px] text-muted">▾</span>
            </button>
            {userMenuOpen && <UserDropdown />}
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-white/10 bg-ink/85 px-2.5 py-2.5 backdrop-blur-xl sm:px-3.5 xl:hidden">
        <Link href="/dashboard" className="flex shrink-0 items-center">
          <ThemedViolitMark className="h-7 w-7 sm:h-8 sm:w-8" />
        </Link>
        <div className="flex min-w-0 items-center gap-1 text-xs sm:gap-1.5" ref={mobileMenuRef}>
          <HeaderTimerPill />
          <ThemeToggle compact />
          <LangToggle compact />
          <div className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((v) => !v)}
              aria-expanded={userMenuOpen}
              aria-label={t("nav.profile")}
              className="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-gold/10 py-1 pr-2.5 pl-1 font-semibold text-cream"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-full bg-gold text-[11px] font-bold text-ink">
                {avatarData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarData} alt={name} className="h-full w-full object-cover" />
                ) : (
                  name.slice(0, 1).toUpperCase()
                )}
              </span>
              <span className="max-w-[78px] truncate">{name}</span>
            </button>
            {userMenuOpen && <UserDropdown />}
          </div>
        </div>
      </header>

      {/* Mobile & Tablet "More" Sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs xl:hidden" onClick={() => setMoreOpen(false)}>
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
      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-40 grid border-t border-white/10 bg-ink/90 backdrop-blur-xl xl:hidden"
        style={{ gridTemplateColumns: `repeat(${primaryMobile.length + 1}, minmax(0, 1fr))` }}
      >
        {primaryMobile.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            className={`flex flex-col items-center gap-0.5 py-2 text-[10px] transition ${active(it.href) ? "text-gold" : "text-muted"}`}
          >
            <Icon name={it.icon} className="h-5 w-5" />
            <span className="max-w-full truncate px-0.5">{t(it.href === "/learn" ? "nav.learnShort" : it.key)}</span>
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          className={`flex flex-col items-center gap-0.5 py-2 text-[10px] transition ${moreOpen ? "text-gold" : "text-muted"}`}
        >
          <Icon name="more" className="h-5 w-5" />
          <span>{en ? "More" : "Thêm"}</span>
        </button>
      </nav>
    </>
  );
}
