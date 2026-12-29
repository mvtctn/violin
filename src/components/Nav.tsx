"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOutEverywhere } from "@/lib/vibeauth-client";
import { LangToggle, useLang, useT } from "@/lib/i18n-client";
import { ThemeToggle } from "@/lib/theme-client";
import { Icon } from "@/components/art/Icons";
import { useInstallWay } from "@/lib/pwa";
import { ThemedViolitLockup, ThemedViolitMark } from "@/components/art/ThemedLogo";
import { HeaderTimerPill } from "@/components/practice/HeaderTimerPill";

type NavItem = { href: string; key: string; icon: string };
/** Năm mục dùng hằng ngày, luôn hiện. */
const MAIN: NavItem[] = [
  { href: "/dashboard", key: "nav.dashboard", icon: "home" },
  { href: "/learn", key: "nav.learn", icon: "map" },
  { href: "/practice", key: "nav.practice", icon: "mic" },
  { href: "/ensemble", key: "nav.ensemble", icon: "piano" },
  { href: "/classes", key: "nav.classes", icon: "users" },
];
/** Các mục còn lại, gom nhóm và mở khi cần. */
const GROUPS: { labelKey: string; items: NavItem[] }[] = [
  {
    labelKey: "nav.g.tools",
    items: [
      { href: "/tuner", key: "nav.tuner", icon: "tuner" },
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

const MORE_GROUPS = [...GROUPS, { labelKey: "nav.g.me", items: EXTRA_USER_ITEMS }];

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
  const installWay = useInstallWay();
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
    // iOS không phát mousedown khi chạm vào chỗ trống
    document.addEventListener("pointerdown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("pointerdown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const active = (h: string) =>
    path === h || (path.startsWith(h + "/") && !(h === "/practice" && path.startsWith("/practice/techniques"))) || (h === "/learn" && path.startsWith("/test"));
  const visible = (items: NavItem[]) => items.filter((it) => !hiddenLinks.includes(it.href));
  const primary = visible(MAIN);
  const teachHref = canTeach ? "/teach" : "/teach/apply";
  const showTeach = !hiddenLinks.includes(teachHref) || (!canTeach && teacherStatus !== "none");

  async function handleSignOut() {
    setUserMenuOpen(false);
    await signOutEverywhere();
    router.replace("/login?logged_out=1");
  }

  const sideLink = (it: NavItem) => (
    <Link
      key={it.href}
      href={it.href}
      aria-current={active(it.href) ? "page" : undefined}
      className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition ${
        active(it.href) ? "bg-gold/15 text-gold ring-1 ring-gold/30 ring-inset" : "text-cream/80 hover:bg-white/5 hover:text-cream"
      }`}
    >
      <Icon name={it.icon} className="h-4 w-4 shrink-0" />
      <span className="truncate">{t(it.key)}</span>
    </Link>
  );

  const userDropdown = () => (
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
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-cream/85 transition hover:bg-white/5 hover:text-gold"
        >
          <Icon name="users" className="h-4 w-4 text-gold" />
          <span>{t("nav.profile")}</span>
        </Link>
        <Link
          href="/schedule"
          onClick={() => setUserMenuOpen(false)}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-cream/85 transition hover:bg-white/5 hover:text-gold"
        >
          <Icon name="calendar" className="h-4 w-4 text-teal" />
          <span>{t("nav.schedule")}</span>
        </Link>
        <Link
          href="/awards"
          onClick={() => setUserMenuOpen(false)}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-cream/85 transition hover:bg-white/5 hover:text-gold"
        >
          <Icon name="award" className="h-4 w-4 text-gold" />
          <span>{t("nav.awards")}</span>
        </Link>
        {showTeach && <Link
          href={teachHref}
          onClick={() => setUserMenuOpen(false)}
          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-cream/85 transition hover:bg-white/5 hover:text-gold"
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
        {installWay !== "installed" && <Link href="/tai-app" onClick={() => setUserMenuOpen(false)} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-cream/85 transition hover:bg-white/5 hover:text-gold">
          {en ? "Get the app" : "Tải ứng dụng"}
        </Link>}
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
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-ink/80 px-3.5 pt-[calc(1rem+var(--sat))] pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-xl xl:flex">
        <Link href="/dashboard" className="mb-4 flex items-center px-1.5">
          <ThemedViolitLockup variant="header" className="h-9 w-auto" />
        </Link>

        <nav className="thin-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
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

          <div className="space-y-1">{primary.map(sideLink)}</div>
          {GROUPS.map((g) => {
            const items = visible(g.items);
            const open = openGroups[g.labelKey] ?? items.some((it) => active(it.href));
            return (
              <div key={g.labelKey} className="space-y-0.5">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenGroups((o) => ({ ...o, [g.labelKey]: !open }))}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-sm font-semibold text-muted transition hover:bg-white/5 hover:text-cream"
                >
                  {t(g.labelKey)}
                  <span aria-hidden className={`text-xs transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
                </button>
                {open && items.map(sideLink)}
              </div>
            );
          })}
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
      <header className="sticky top-(--sat) z-30 hidden h-14 items-center justify-between border-b border-white/10 bg-ink/85 px-6 backdrop-blur-xl xl:flex">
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
            {userMenuOpen && userDropdown()}
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Top Header */}
      <header className="sticky top-(--sat) z-30 flex items-center justify-between gap-2 border-b border-white/10 bg-ink/85 px-2.5 py-2.5 backdrop-blur-xl sm:px-3.5 xl:hidden">
        <Link href="/dashboard" aria-label="Violit" className="flex min-h-10 min-w-10 shrink-0 items-center">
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
              className="inline-flex items-center min-h-10 gap-1.5 rounded-full border border-gold/35 bg-gold/10 py-1 pr-2.5 pl-1 font-semibold text-cream"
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
            {userMenuOpen && userDropdown()}
          </div>
        </div>
      </header>

      {/* Mobile & Tablet "More" Sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs xl:hidden" onClick={() => setMoreOpen(false)}>
          <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] mx-auto max-h-[70dvh] max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border border-white/10 bg-[#17111d] p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {MORE_GROUPS.map((g) => (
              <div key={g.labelKey} className="mb-4 last:mb-0">
                <div className="mb-2 px-1 text-sm font-semibold text-muted">{t(g.labelKey)}</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {visible(g.items).map((it) => (
                    <Link
                      key={it.href}
                      href={it.href}
                      onClick={() => setMoreOpen(false)}
                      className={`flex items-center gap-2 rounded-2xl border p-3 text-sm font-medium transition ${
                        active(it.href) ? "border-gold/40 bg-gold/15 text-gold" : "border-white/10 bg-white/[0.03] text-cream/85 hover:bg-white/10"
                      }`}
                    >
                      <Icon name={it.icon} className="h-4 w-4 shrink-0" />
                      <span className="min-w-0 leading-snug">{t(it.key)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav
        className="pb-safe px-safe fixed inset-x-0 bottom-0 z-40 grid border-t border-white/10 bg-ink/90 backdrop-blur-xl xl:hidden"
        style={{ gridTemplateColumns: `repeat(${primary.length + 1}, minmax(0, 1fr))` }}
      >
        {primary.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active(it.href) ? "page" : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] transition ${active(it.href) ? "text-gold" : "text-muted"}`}
          >
            <Icon name={it.icon} className="h-5 w-5" />
            <span className="max-w-full truncate px-0.5">{t(it.href === "/learn" ? "nav.learnShort" : it.key)}</span>
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] transition ${moreOpen ? "text-gold" : "text-muted"}`}
        >
          <Icon name="more" className="h-5 w-5" />
          <span>{en ? "More" : "Thêm"}</span>
        </button>
      </nav>
    </>
  );
}
