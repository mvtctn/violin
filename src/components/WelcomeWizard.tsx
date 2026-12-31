"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { CLASSES_OPEN } from "@/lib/classes-open";
import { api } from "@/lib/client";
import { safeNext } from "@/lib/safe-next";
import { TIMEZONES } from "@/lib/timezones";
import { useLang, useT } from "@/lib/i18n-client";
import { AvatarPicker } from "./AvatarPicker";
import { Icon } from "./art/Icons";


const GOALS = [
  { id: "hobby", key: "ob.goalHobby" },
  { id: "classic", key: "ob.goalClassic" },
  { id: "exam", key: "ob.goalExam" },
  { id: "ensemble", key: "ob.goalEnsemble" },
];

/** Bước chọn học viên hay giáo viên chỉ cần khi có phần lớp học. */
const FIRST = CLASSES_OPEN ? 1 : 2;

export function WelcomeWizard({
  initialName,
  initialRole,
  initialAvatar,
}: {
  initialName: string;
  initialRole: "student" | "teacher";
  initialAvatar: string | null;
}) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const params = useSearchParams();
  const nextUrl = safeNext(params.get("next"));

  const [step, setStep] = useState(FIRST);
  const [role, setRole] = useState<"student" | "teacher">(CLASSES_OPEN && initialRole === "teacher" ? "teacher" : "student");
  const [displayName, setDisplayName] = useState(initialName);
  const [avatarData, setAvatarData] = useState<string | null>(initialAvatar);
  const [locale, setLocale] = useState<"vi" | "en">(lang);
  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh");
  const [isMinor, setIsMinor] = useState(false);
  const [guardianName, setGuardianName] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");

  // Student fields
  const [skillLevel, setSkillLevel] = useState<"new" | "beginner" | "intermediate" | "advanced">("new");
  const [goals, setGoals] = useState<string[]>(["hobby"]);
  const [instrumentSize, setInstrumentSize] = useState<"4/4" | "3/4" | "1/2" | "1/4" | "unknown">("4/4");
  const [dailyGoal, setDailyGoal] = useState(15);

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const toggleArr = (arr: string[], item: string) =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const finishOnboarding = async (skip = false) => {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/profile", "PATCH", {
        onboarded: true,
        displayName: displayName || initialName || "Violinist",
        avatarData,
        locale,
        timezone,
        isMinor,
        skillLevel,
        goals,
        instrumentSize,
        dailyGoal,
      });

      if (!skip && isMinor && guardianEmail.trim() && guardianName.trim().length >= 2) {
        const ownEmail = await api("/api/consent/request", "POST", {
          guardianEmail: guardianEmail.trim(),
          guardianName: guardianName.trim(),
        }).then(
          () => false,
          (e: unknown) => e instanceof Error && e.message === "guardian_email_is_own",
        );
        if (ownEmail) {
          setErr(t("ob.guardianOwnEmail"));
          return;
        }
      }

      if (skip) {
        router.replace(nextUrl ?? "/dashboard");
        router.refresh();
        return;
      }
      if (role === "teacher" && !isMinor && !nextUrl) {
        router.replace("/teach/apply");
        router.refresh();
        return;
      }
      setStep(4);
      router.refresh();
    } catch {
      setErr(t("c.errSave"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl py-4 sm:py-8">
      {/* Progress */}
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted">
          <span>{t("ob.step", { a: step - FIRST + 1, b: 5 - FIRST })}</span>
          {step < 4 && (
            <button type="button" onClick={() => void finishOnboarding(true)} className="hover:text-cream">
              {t("ob.skip")} →
            </button>
          )}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-[#CFA55B] transition-all duration-300"
            style={{ width: `${((step - FIRST + 1) / (5 - FIRST)) * 100}%` }}
          />
        </div>
      </div>

      <div className="card p-5 sm:p-8">
        {step === 1 && (
          <div className="space-y-5">
            <h1 className="font-display text-xl font-bold text-[#F6EDDF] sm:text-3xl">{t("ob.title1")}</h1>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["student", "teacher"] as const).map((r) => {
                const on = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`rounded-2xl border p-5 text-left transition ${
                      on
                        ? "border-[#CFA55B] bg-[#171020] ring-1 ring-[#CFA55B]"
                        : "border-white/10 bg-[#171020]/60 hover:border-white/25"
                    }`}
                  >
                    <div className={`mb-3 grid h-11 w-11 place-items-center rounded-xl ${on ? "bg-[#CFA55B] text-[#171020]" : "bg-white/10 text-[#CFA55B]"}`}>
                      <Icon name={r === "teacher" ? "users" : "violin"} className="h-5 w-5" />
                    </div>
                    <div className="font-display text-xl font-bold text-[#F6EDDF]">
                      {r === "teacher"
                        ? lang === "en" ? "I want to teach on Violit" : "Tôi muốn dạy trên Violit"
                        : t("ob.studentTitle")}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#F6EDDF]/75">
                      {r === "teacher"
                        ? lang === "en"
                          ? "You use Violit as a student while waiting for review. Once approved by an admin, the /teach workspace unlocks."
                          : "Bạn dùng Violit như học viên trong lúc chờ duyệt. Sau khi được admin duyệt, khu giáo viên sẽ mở."
                        : t("ob.studentDesc")}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h2 className="font-display text-2xl font-bold text-[#F6EDDF]">{t("ob.title2")}</h2>
            <AvatarPicker value={avatarData} displayName={displayName} onChange={setAvatarData} />
            <label className="block">
              <span className="text-xs text-muted">{t("pr.name")}</span>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value.slice(0, 60))} className="input mt-1 bg-[#171020]" />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs text-muted">{t("c.lang")}</span>
                <select value={locale} onChange={(e) => setLocale(e.target.value as "vi" | "en")} className="input mt-1 bg-[#171020] text-sm">
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-muted">{t("ob.timezone")}</span>
                <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="input mt-1 bg-[#171020] text-sm">
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>{tz}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-[#171020] p-4">
              <input type="checkbox" checked={isMinor} onChange={(e) => setIsMinor(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#CFA55B]" />
              <div>
                <div className="text-sm font-semibold text-[#F6EDDF]">{t("ob.minorLabel")}</div>
                <p className="mt-1 text-xs text-muted">{t("ob.minorNote")}</p>
              </div>
            </label>
            {isMinor && (
              <div className="grid gap-3 rounded-2xl border border-[#CFA55B]/30 bg-[#171020] p-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs text-muted">{lang === "en" ? "Parent / guardian name" : "Tên phụ huynh / người giám hộ"}</span>
                  <input value={guardianName} onChange={(e) => setGuardianName(e.target.value.slice(0, 80))} className="input mt-1 bg-[#2A1B37] text-sm" />
                </label>
                <label className="block">
                  <span className="text-xs text-muted">{lang === "en" ? "Parent / guardian email" : "Email phụ huynh"}</span>
                  <input type="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value.slice(0, 120))} className="input mt-1 bg-[#2A1B37] text-sm" />
                </label>
              </div>
            )}
          </div>
        )}

        {step === 3 && role === "student" && (
          <div className="space-y-5">
            <h2 className="font-display text-2xl font-bold text-[#F6EDDF]">{t("ob.title3Student")}</h2>
            <label className="block">
              <span className="text-xs text-muted">{t("ob.skillLabel")}</span>
              <select
                value={skillLevel}
                onChange={(e) => setSkillLevel(e.target.value as typeof skillLevel)}
                className="input mt-1 bg-[#171020] text-sm"
              >
                <option value="new">{t("ob.skillNew")}</option>
                <option value="beginner">{t("ob.skillBeginner")}</option>
                <option value="intermediate">{t("ob.skillInter")}</option>
                <option value="advanced">{t("ob.skillAdv")}</option>
              </select>
            </label>

            <div>
              <span className="text-xs text-muted">{t("ob.goalsLabel")}</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {GOALS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGoals((cur) => toggleArr(cur, g.id))}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      goals.includes(g.id)
                        ? "border-[#CFA55B] bg-[#CFA55B] text-[#171020]"
                        : "border-white/15 bg-[#171020] text-cream"
                    }`}
                  >
                    {t(g.key)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-xs text-muted">{t("ob.sizeLabel")}</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {(["4/4", "3/4", "1/2", "1/4", "unknown"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setInstrumentSize(sz)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                      instrumentSize === sz
                        ? "border-[#5FB3A1] bg-[#5FB3A1] text-[#171020]"
                        : "border-white/15 bg-[#171020] text-cream"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted">{t("ob.sizeGuide")}</p>
            </div>

            <label className="block">
              <span className="text-xs text-muted">{t("pr.goal", { n: dailyGoal })}</span>
              <input type="range" min={5} max={120} step={5} value={dailyGoal} onChange={(e) => setDailyGoal(Number(e.target.value))} className="mt-2 w-full accent-[#CFA55B]" />
            </label>
          </div>
        )}

        {step === 3 && role === "teacher" && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#F6EDDF]">
              {lang === "en" ? "Teacher verification required" : "Cần nộp đơn & chờ duyệt giáo viên"}
            </h2>
            <p className="text-sm leading-relaxed text-[#F6EDDF]/80">
              {lang === "en"
                ? "After finishing setup, you will be redirected to the Teacher Application form (/teach/apply). You can use Violit as a learner until an admin approves your application."
                : "Sau khi hoàn tất bước này, bạn sẽ được chuyển tới đơn đăng ký giáo viên (/teach/apply). Trong lúc chờ admin duyệt, bạn vẫn học bình thường như học viên."}
            </p>
            {isMinor && (
              <div className="rounded-2xl border border-[#C55D8A]/50 bg-[#C55D8A]/10 p-3 text-xs text-[#F6EDDF]">
                {lang === "en"
                  ? "Note: accounts under 16 cannot apply as teachers."
                  : "Lưu ý: tài khoản dưới 16 tuổi chưa thể nộp đơn làm giáo viên."}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#5FB3A1] text-[#171020]">
              <Icon name="check" className="h-7 w-7" strokeWidth={2.5} />
            </div>
            <h2 className="font-display text-3xl font-bold text-[#F6EDDF]">{t("ob.doneTitle")}</h2>
            <p className="text-sm text-[#F6EDDF]/80">
              {role === "teacher" ? t("ob.doneTeacher") : t("ob.doneStudent")}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {nextUrl && nextUrl.startsWith("/") ? (
                <button type="button" onClick={() => router.replace(nextUrl)} className="rounded-xl bg-[#CFA55B] px-5 py-3 text-sm font-semibold text-[#171020]">
                  {t("ob.next")} →
                </button>
              ) : role === "teacher" && !isMinor ? (
                <button type="button" onClick={() => router.replace("/teach/apply")} className="rounded-xl bg-[#CFA55B] px-5 py-3 text-sm font-semibold text-[#171020]">
                  {lang === "en" ? "Go to Teacher Application" : "Nộp đơn giáo viên"}
                </button>
              ) : (
                <>
                  <button type="button" onClick={() => router.replace("/learn")} className="rounded-xl bg-[#CFA55B] px-5 py-3 text-sm font-semibold text-[#171020]">
                    {t("ob.startLesson")}
                  </button>
                  {CLASSES_OPEN && (
                    <button type="button" onClick={() => router.replace("/classes")} className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-[#F6EDDF]">
                      {t("ob.enterCode")}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {err && <p className="mt-4 text-sm text-red-300">{err}</p>}

        {step < 4 && (
          <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(FIRST, s - 1))}
              disabled={step === FIRST}
              className="rounded-xl border border-white/15 px-5 py-2.5 text-sm text-cream disabled:opacity-35"
            >
              {t("ob.back")}
            </button>
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="rounded-xl bg-[#CFA55B] px-5 py-3 text-sm font-semibold text-[#171020]"
              >
                {t("ob.next")} →
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void finishOnboarding(false)}
                className="rounded-xl bg-[#CFA55B] px-5 py-3 text-sm font-semibold text-[#171020] disabled:opacity-50"
              >
                {busy ? t("c.saving") : t("ob.finish")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
