"use client";
import { useEffect, useState } from "react";
import { getAudioLatency } from "@/lib/audio/engine";
import type { GradeLevel } from "@/lib/audio/grade";
import { measureRoundTrip } from "@/lib/audio/mic-delay";
import { A4_MAX, A4_MIN, getA4, getMicDelay, setA4, setMicDelay } from "@/lib/audio/tuning";
import { NumberField } from "@/components/NumberField";
import { useT } from "@/lib/i18n-client";

/** Mức chấm, đo độ trễ micro và chuẩn La. Độ trễ và chuẩn La dùng chung cho mọi màn hình trên máy này. */
export function MicSettings({ level, onLevel, busy }: { level: GradeLevel; onLevel: (l: GradeLevel) => void; busy: boolean }) {
  const t = useT();
  const [delay, setDelay] = useState<number | null>(null);
  const [a4, setA4State] = useState(440);
  const [state, setState] = useState<"idle" | "run" | "fail" | "denied">("idle");
  useEffect(() => {
    setDelay(getMicDelay());
    setA4State(getA4());
  }, []);

  async function measure() {
    setState("run");
    try {
      const trip = await measureRoundTrip();
      if (trip === null) return setState("fail");
      const own = trip - getAudioLatency();
      setMicDelay(own);
      setDelay(own);
      setState("idle");
    } catch {
      setState("denied");
    }
  }

  return (
    <div className="space-y-2.5 text-xs">
      <div className="space-y-1.5">
        <div className="text-muted">{t("mic.level")}</div>
        <div className="grid grid-cols-3 gap-1" role="group" aria-label={t("mic.level")}>
          {(["easy", "medium", "hard"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => onLevel(l)} className={`min-h-9 rounded-lg px-2 py-1.5 text-[11px] font-semibold ${level === l ? "bg-gold text-ink" : "bg-white/5 text-muted hover:text-cream"}`}>
              {t(`mic.${l}`)}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted">{t(`mic.${level}Hint`)}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted">
          {t("mic.delay")}: <b className="text-cream">{delay === null ? t("mic.auto") : `${Math.round((delay + getAudioLatency()) * 1000)} ms`}</b>
        </span>
        <span className="flex gap-1.5">
          {delay !== null && state !== "run" && (
            <button
              type="button"
              onClick={() => {
                setMicDelay(null);
                setDelay(null);
              }}
              className="min-h-9 rounded-lg px-2 text-[11px] text-muted underline hover:text-cream"
            >
              {t("mic.reset")}
            </button>
          )}
          <button type="button" onClick={() => void measure()} disabled={busy || state === "run"} className="min-h-9 rounded-lg border border-white/15 px-2.5 text-[11px] font-semibold text-cream hover:border-gold/50 disabled:opacity-50">
            {state === "run" ? t("mic.measuring") : t("mic.measure")}
          </button>
        </span>
      </div>
      <p className={`text-[11px] ${state === "fail" || state === "denied" ? "text-amber" : "text-muted"}`} aria-live="polite">
        {state === "fail" ? t("mic.fail") : state === "denied" ? t("mic.denied") : t("mic.delayHint")}
      </p>
      <label className="flex items-center justify-between gap-2">
        <span className="text-muted">{t("tu.a4")}</span>
        <span className="flex items-center gap-1.5">
          <NumberField
            min={A4_MIN}
            max={A4_MAX}
            value={a4}
            disabled={busy}
            onChange={(v) => {
              setA4(v);
              setA4State(getA4());
            }}
            className="input !w-20 !py-1"
          />
          Hz
        </span>
      </label>
    </div>
  );
}
