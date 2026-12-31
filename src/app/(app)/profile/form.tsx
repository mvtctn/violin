"use client";
import Link from "next/link";
import { CLASSES_OPEN } from "@/lib/classes-open";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { TIMEZONES } from "@/lib/timezones";
import { signOutEverywhere } from "@/lib/vibeauth-client";
import { LangToggle, useT } from "@/lib/i18n-client";
import { AvatarPicker } from "@/components/AvatarPicker";
import { BlockedPeople } from "@/components/BlockedPeople";
import type { Profile } from "@/lib/progress";

type TabId = "profile" | "classes" | "teacher" | "settings" | "privacy" | "data";

type TeacherProfileData = {
  headline: string | null;
  experience_years: number | null;
  teaching_levels: string[];
  languages: string[];
  contact_note: string | null;
  verified: boolean;
} | null;

type StudentClassRow = {
  id: string;
  name: string;
  role: string;
  status: string;
  teacher_name: string;
  pending_assignments: number;
};

export function ProfileForm({
  profile,
  email,
  lessonsDone,
  badgesCount,
  certsCount,
  history,
  teacherProfile,
  studentClasses,
  activeOwnedClasses,
}: {
  profile: Profile;
  email: string;
  lessonsDone: number;
  badgesCount: number;
  certsCount: number;
  history: { d: string; minutes: number }[];
  teacherProfile: TeacherProfileData;
  studentClasses: StudentClassRow[];
  activeOwnedClasses: number;
}) {
  const router = useRouter();
  const t = useT();
  const [tab, setTab] = useState<TabId>("profile");

  // Profile fields
  const [displayName, setDisplayName] = useState(profile.display_name || "");
  const [avatarData, setAvatarData] = useState<string | null>(profile.avatar_data);
  const [bio, setBio] = useState(profile.bio || "");
  const [city, setCity] = useState(profile.city || "");
  const [skillLevel, setSkillLevel] = useState<string>(profile.skill_level || "new");
  const [goals] = useState<string[]>(profile.goals || []);
  const [instrumentSize, setInstrumentSize] = useState<string>(profile.instrument_size || "4/4");

  // Settings
  const [dailyGoal, setDailyGoal] = useState(profile.daily_goal_min);
  const [timezone, setTimezone] = useState(profile.timezone || "Asia/Ho_Chi_Minh");
  const [reminder, setReminder] = useState(!!profile.practice_reminder);

  // Privacy
  const [showLb, setShowLb] = useState(!!profile.show_on_leaderboard);
  const [pubProf, setPubProf] = useState(!!profile.public_profile);
  const [showCerts, setShowCerts] = useState(!!profile.show_certificates);
  const [handle, setHandle] = useState(profile.handle || "");
  const [isMinor] = useState(!!profile.is_minor);

  // Teacher (chỉ sửa được khi đã duyệt teacher_status === "approved")
  const [teacherApproved, setTeacherApproved] = useState(profile.teacher_status === "approved");
  const [headline, setHeadline] = useState(teacherProfile?.headline || "");
  const [expYears, setExpYears] = useState<number>(teacherProfile?.experience_years ?? 0);
  const [teachingLevels, setTeachingLevels] = useState<string[]>(teacherProfile?.teaching_levels || []);
  const [languages, setLanguages] = useState<string[]>(teacherProfile?.languages || ["vi"]);
  const [contactNote, setContactNote] = useState(teacherProfile?.contact_note || "");

  // Delete confirm
  const [delText, setDelText] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const tabs: { id: TabId; label: string; show?: boolean }[] = [
    { id: "profile", label: t("pf.tabProfile") },
    { id: "classes", label: t("pf.tabClasses"), show: CLASSES_OPEN },
    { id: "teacher", label: t("pf.tabTeacher"), show: CLASSES_OPEN && teacherApproved },
    { id: "settings", label: t("pf.tabSettings") },
    { id: "privacy", label: t("pf.tabPrivacy") },
    { id: "data", label: t("pf.tabData") },
  ].filter((x) => x.show !== false) as { id: TabId; label: string }[];

  const saveAll = async (extra?: Record<string, unknown>) => {
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/profile", "PATCH", {
        displayName,
        avatarData,
        bio: bio || null,
        city: city || null,
        skillLevel: (skillLevel || null) as "new" | "beginner" | "intermediate" | "advanced" | null,
        goals,
        instrumentSize: (instrumentSize || null) as "4/4" | "3/4" | "1/2" | "1/4" | "unknown" | null,
        dailyGoal,
        timezone,
        practiceReminder: reminder,
        showOnLeaderboard: isMinor ? false : showLb,
        publicProfile: isMinor ? false : pubProf,
        showCertificates: showCerts,
        handle: handle.trim() || null,
        ...(teacherApproved
          ? {
              teacherProfile: {
                headline: headline || null,
                experienceYears: expYears,
                teachingLevels,
                languages,
                contactNote: contactNote || null,
              },
            }
          : {}),
        ...extra,
      });
      setMsg({ text: t("pr.saved"), ok: true });
      router.refresh();
    } catch (e: unknown) {
      const code = e instanceof Error ? e.message : "";
      if (code.includes("handle_taken")) setMsg({ text: t("pf.handleTaken"), ok: false });
      else if (code.includes("teacher_has_active_classes")) setMsg({ text: t("pf.switchBlocked"), ok: false });
      else setMsg({ text: t("c.errSave"), ok: false });
    } finally {
      setBusy(false);
    }
  };

  const stopTeaching = async () => {
    if (activeOwnedClasses > 0) {
      setMsg({ text: t("pf.switchBlocked"), ok: false });
      return;
    }
    setTeacherApproved(false);
    await saveAll({ stopTeaching: true });
  };

  const leaveClass = async (classId: string) => {
    if (!confirm(t("pf.confirmLeave"))) return;
    try {
      await api(`/api/classes/${classId}/leave`, "POST", {});
      router.refresh();
    } catch {
      setMsg({ text: t("c.errGeneric"), ok: false });
    }
  };

  const deleteAccount = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/profile/delete", "POST", { confirm: delText });
      await signOutEverywhere();
      router.replace("/login?deleted=1");
    } catch (e: unknown) {
      const code = e instanceof Error ? e.message : "";
      setMsg({ text: code.includes("active_students") ? t("pf.deleteBlocked") : code.includes("last_owner") ? t("pf.deleteLastOwner") : t("c.errGeneric"), ok: false });
    } finally {
      setBusy(false);
    }
  };

  // Build 84-day (12-week) flat heatmap grid
  const histMap = new Map(history.map((h) => [h.d, h.minutes]));
  const days: { d: string; min: number }[] = [];
  const today = Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()));
  for (let i = 83; i >= 0; i--) {
    const key = new Date(today - i * 86400000).toISOString().slice(0, 10);
    days.push({ d: key, min: histMap.get(key) ?? 0 });
  }

  return (
    <div className="space-y-5">
      {/* Header identity card */}
      <div className="flex flex-wrap items-center justify-between gap-4 card p-5">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-gold bg-night">
            {avatarData ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarData} alt={displayName} className="h-full w-full object-cover" />
            ) : (
              <span className="font-display text-xl font-bold text-gold">
                {(displayName || "V").slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-bold text-cream sm:text-2xl">{displayName || t("pr.title")}</h1>
              <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-[11px] font-semibold text-gold-light">
                {CLASSES_OPEN && teacherApproved ? t("nav.roleTeacher") : t("nav.roleStudent")}
              </span>
            </div>
            <p className="text-xs text-muted">{email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={async () => {
            await signOutEverywhere();
            router.replace("/login?logged_out=1");
          }}
          className="btn btn-ghost !px-4 !py-2 text-sm"
        >
          {t("nav.logout")}
        </button>
      </div>

      {/* Tabs */}
      <div className="thin-scroll flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition ${
              tab === tb.id
                ? "border-gold bg-gold text-night"
                : "border-white/10 bg-night text-cream/80 hover:border-white/25"
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="card p-5 sm:p-6">
        {tab === "profile" && (
          <div className="space-y-6">
            <AvatarPicker value={avatarData} displayName={displayName} onChange={setAvatarData} />

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ["XP", profile.xp, "var(--color-gold)"],
                [t("d.streak"), profile.streak, "var(--color-teal)"],
                [t("pf.statMinutes"), profile.total_minutes, "var(--color-gold-light)"],
                [t("pf.statLessons"), lessonsDone, "var(--color-cream)"],
                [t("lb.colBadges"), badgesCount, "var(--color-rose)"],
                [t("pf.statCerts"), certsCount, "var(--color-teal)"],
              ].map(([lbl, val, col]) => (
                <div key={String(lbl)} className="rounded-xl bg-night p-3 text-center">
                  <div className="font-display text-xl font-bold tabular-nums" style={{ color: String(col) }}>
                    {val}
                  </div>
                  <div className="mt-0.5 text-xs text-muted">{lbl}</div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs text-muted">{t("pr.name")}</span>
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value.slice(0, 60))} className="input mt-1 bg-night" />
              </label>
              <label className="block">
                <span className="text-xs text-muted">{t("pf.city")}</span>
                <input value={city} onChange={(e) => setCity(e.target.value.slice(0, 60))} className="input mt-1 bg-night" />
              </label>
            </div>

            <label className="block">
              <span className="text-xs text-muted">{t("pf.bio")}</span>
              <textarea value={bio} onChange={(e) => setBio(e.target.value.slice(0, 280))} rows={3} className="input mt-1 bg-night text-sm" />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs text-muted">{t("ob.skillLabel")}</span>
                <select value={skillLevel} onChange={(e) => setSkillLevel(e.target.value)} className="input mt-1 bg-night text-sm">
                  <option value="new">{t("ob.skillNew")}</option>
                  <option value="beginner">{t("ob.skillBeginner")}</option>
                  <option value="intermediate">{t("ob.skillInter")}</option>
                  <option value="advanced">{t("ob.skillAdv")}</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-muted">{t("ob.sizeLabel")}</span>
                <select value={instrumentSize} onChange={(e) => setInstrumentSize(e.target.value)} className="input mt-1 bg-night text-sm">
                  {["4/4", "3/4", "1/2", "1/4", "unknown"].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>

            {/* 12-week flat heatmap */}
            <div>
              <div className="mb-2 text-xs font-semibold text-muted">{t("pf.heatmapTitle")}</div>
              <div className="grid grid-cols-12 gap-1 sm:grid-cols-[repeat(21,minmax(0,1fr))]">
                {days.map((day) => {
                  const bg =
                    day.min === 0
                      ? "color-mix(in srgb, var(--color-cream) 9%, transparent)"
                      : day.min < 15
                        ? "color-mix(in srgb, var(--color-gold) 35%, transparent)"
                        : day.min < 30
                          ? "color-mix(in srgb, var(--color-gold) 65%, transparent)"
                          : "var(--color-gold)";
                  return (
                    <span
                      key={day.d}
                      title={`${day.d}: ${day.min} min`}
                      className="aspect-square rounded-[3px] border border-white/5"
                      style={{ backgroundColor: bg }}
                    />
                  );
                })}
              </div>
            </div>

            <button disabled={busy} onClick={() => void saveAll()} className="rounded-xl bg-gold px-5 py-3 text-sm font-semibold text-night">
              {t("pr.save")}
            </button>
          </div>
        )}

        {tab === "classes" && (
          <div className="space-y-3">
            {studentClasses.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted">
                <p>{t("pf.noClasses")}</p>
                <Link href="/classes" className="mt-3 inline-block rounded-xl bg-gold px-5 py-2.5 text-xs font-semibold text-night">
                  {t("ob.enterCode")}
                </Link>
              </div>
            ) : (
              studentClasses.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-night p-4">
                  <div>
                    <Link href={`/classes/${c.id}`} className="font-semibold text-cream hover:text-gold">
                      {c.name}
                    </Link>
                    <div className="mt-0.5 text-xs text-muted">
                      {t("jn.teacher")}: {c.teacher_name} · {c.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href={`/classes/${c.id}`} className="rounded-full border border-white/15 px-3 py-1 text-xs text-cream hover:bg-white/10">
                      {t("ob.next")}
                    </Link>
                    {c.role === "student" && (
                      <button type="button" onClick={() => void leaveClass(c.id)} className="rounded-full border border-red-400/30 px-3 py-1 text-xs text-red-300 hover:bg-red-500/15">
                        {t("pf.leaveClass")}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "teacher" && teacherApproved && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-white/15 bg-night px-3 py-1 text-xs text-muted">
                {teacherProfile?.verified ? t("pf.verified") : t("pf.unverified")}
              </span>
              {pubProf && handle && (
                <Link href={`/u/${handle}`} className="text-xs font-semibold text-gold hover:underline">
                  {t("pf.viewPublic")} →
                </Link>
              )}
            </div>
            <label className="block">
              <span className="text-xs text-muted">{t("pf.headline")}</span>
              <input value={headline} onChange={(e) => setHeadline(e.target.value.slice(0, 120))} className="input mt-1 bg-night" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs text-muted">{t("pf.expYears")}</span>
                <input type="number" min={0} max={70} value={expYears} onChange={(e) => setExpYears(Number(e.target.value))} className="input mt-1 bg-night" />
              </label>
              <label className="block">
                <span className="text-xs text-muted">{t("pf.languages")}</span>
                <input
                  value={languages.join(", ")}
                  onChange={(e) => setLanguages(e.target.value.split(",").map((x) => x.trim()).filter(Boolean))}
                  className="input mt-1 bg-night"
                />
              </label>
            </div>
            <div>
              <span className="text-xs text-muted">{t("pf.teachingLevels")}</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {["Cơ bản", "Sơ cấp", "Trung cấp", "Nâng cao"].map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setTeachingLevels((cur) => (cur.includes(lv) ? cur.filter((x) => x !== lv) : [...cur, lv]))}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                      teachingLevels.includes(lv) ? "border-gold bg-gold text-night" : "border-white/15 bg-night text-cream"
                    }`}
                  >
                    {t(`tier.${lv}`)}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="text-xs text-muted">{t("pf.contactNote")}</span>
              <input value={contactNote} onChange={(e) => setContactNote(e.target.value.slice(0, 240))} className="input mt-1 bg-night" />
            </label>
            <button disabled={busy} onClick={() => void saveAll()} className="rounded-xl bg-gold px-5 py-3 text-sm font-semibold text-night">
              {t("pr.save")}
            </button>
          </div>
        )}

        {tab === "settings" && (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-2xl bg-night px-4 py-3">
              <span className="text-sm">{t("c.lang")}</span>
              <LangToggle compact />
            </div>

            <label className="block">
              <span className="text-xs text-muted">{t("pr.goal", { n: dailyGoal })}</span>
              <input type="range" min={5} max={180} step={5} value={dailyGoal} onChange={(e) => setDailyGoal(Number(e.target.value))} className="mt-2 w-full accent-gold" />
            </label>

            <label className="block">
              <span className="text-xs text-muted">{t("ob.timezone")}</span>
              <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="input mt-1 bg-night">
                {[...new Set([timezone, ...TIMEZONES])].map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-night px-4 py-3">
              <span className="text-sm">{t("pf.reminder")}</span>
              <input type="checkbox" checked={reminder} onChange={(e) => setReminder(e.target.checked)} className="h-5 w-5 accent-gold" />
            </label>

            {CLASSES_OPEN && <div className="rounded-2xl border border-white/10 bg-night p-4">
              <div className="mb-2 text-sm font-semibold">{t("pf.roleSwitch")}</div>
              <div className="flex flex-wrap gap-2">
                {!teacherApproved ? (
                  <Link href="/teach/apply" className="rounded-xl bg-gold px-4 py-2.5 text-xs font-semibold text-night">
                    {t("pf.switchTeacher")}
                  </Link>
                ) : (
                  <button type="button" onClick={() => void stopTeaching()} className="rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold text-cream">
                    {t("pf.switchStudent")}
                  </button>
                )}
              </div>
              {teacherApproved && activeOwnedClasses > 0 && (
                <p className="mt-2 text-xs text-muted">{t("pf.switchBlocked")}</p>
              )}
            </div>}

            <button disabled={busy} onClick={() => void saveAll()} className="rounded-xl bg-gold px-5 py-3 text-sm font-semibold text-night">
              {t("pr.save")}
            </button>
          </div>
        )}

        {tab === "privacy" && (
          <div className="space-y-4">
            {isMinor && (
              <div className="rounded-2xl border border-gold/40 bg-gold/10 p-3.5 text-xs text-gold-light">
                {t("pf.minorLocked")}
              </div>
            )}
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-night px-4 py-3">
              <span className="text-sm">{t("pr.showLb")}</span>
              <input type="checkbox" disabled={isMinor} checked={isMinor ? false : showLb} onChange={(e) => setShowLb(e.target.checked)} className="h-5 w-5 accent-gold" />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-night px-4 py-3">
              <span className="text-sm">{t("pf.publicProfile")}</span>
              <input type="checkbox" disabled={isMinor} checked={isMinor ? false : pubProf} onChange={(e) => setPubProf(e.target.checked)} className="h-5 w-5 accent-gold" />
            </label>
            <label className="block">
              <span className="text-xs text-muted">{t("pf.handle")}</span>
              <input value={handle} onChange={(e) => setHandle(e.target.value.slice(0, 32))} disabled={isMinor} placeholder="my-violin" className="input mt-1 bg-night" />
              <span className="mt-1 block text-[11px] text-muted">{t("pf.handleHint")}</span>
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-night px-4 py-3">
              <span className="text-sm">{t("pf.showCerts")}</span>
              <input type="checkbox" checked={showCerts} onChange={(e) => setShowCerts(e.target.checked)} className="h-5 w-5 accent-gold" />
            </label>
            <button disabled={busy} onClick={() => void saveAll()} className="rounded-xl bg-gold px-5 py-3 text-sm font-semibold text-night">
              {t("pr.save")}
            </button>
          </div>
        )}

        {tab === "data" && (
          <div className="space-y-6">
            <a href="/quyen-rieng-tu" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center text-sm text-gold underline underline-offset-4">
              {t("pf.policy")}
            </a>
            <a href="/dieu-khoan" target="_blank" rel="noopener" className="ml-5 inline-flex min-h-11 items-center text-sm text-gold underline underline-offset-4">
              {t("pf.terms")}
            </a>
            <div className="rounded-2xl bg-night p-4">
              <div className="text-sm font-semibold">{t("pf.exportBtn")}</div>
              <p className="mt-1 text-xs text-muted">{t("pf.exportDesc")}</p>
              <a
                href="/api/profile/export"
                className="mt-3 inline-block rounded-xl border border-teal/50 bg-teal/15 px-4 py-2 text-xs font-semibold text-teal hover:bg-teal/25"
              >
                {t("pf.exportBtn")}
              </a>
            </div>

            <BlockedPeople />

            <div className="rounded-2xl border border-red-400/30 bg-red-950/20 p-4">
              <div className="text-sm font-semibold text-red-200">{t("pf.deleteTitle")}</div>
              <p className="mt-1 text-xs text-red-200/75">{t("pf.deleteDesc")}</p>
              <label className="mt-3 block">
                <span className="text-xs text-red-200/80">{t("pf.deletePrompt")}</span>
                <input value={delText} onChange={(e) => setDelText(e.target.value)} className="input mt-1 bg-night" placeholder="DELETE" />
              </label>
              <button
                type="button"
                disabled={busy || !["XOÁ", "XOA", "DELETE"].includes(delText.trim().toUpperCase())}
                onClick={() => void deleteAccount()}
                className="mt-3 rounded-xl bg-red-500/80 px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-35"
              >
                {t("pf.deleteBtn")}
              </button>
            </div>
          </div>
        )}

        {msg && <p className={`mt-4 text-sm ${msg.ok ? "text-teal" : "text-red-300"}`}>{msg.text}</p>}
      </div>
    </div>
  );
}
