"use client";
import { Icon } from "@/components/art/Icons";
import { A4_MAX, A4_MIN, toConcert } from "@/lib/audio/tuning";
import { freqToNote, noteName, noteToMidi, STRINGS, stringLabel } from "@/lib/music";
import { useLang, useT } from "@/lib/i18n-client";
import { NumberField } from "../NumberField";
import { ViolinSvg } from "../ViolinArt";
import { Gauge } from "./Gauge";
import { useTuner } from "./use-tuner";

/** Tuner violin: tự nhận dây gần nhất hoặc chọn dây, kim lệch cent, đồ thị cao độ, phát nốt chuẩn. */
export function Tuner() {
  const t = useT();
  const lang = useLang();
  const { on, mode, setMode, freq, cents, strIdx, tuned, history, err, a4, changeA4, tone, start, stop } = useTuner();

  const s = strIdx != null ? STRINGS[strIdx] : null;
  const status = cents == null ? t("tu.idle") : Math.abs(cents) <= 5 ? t("tu.inTune") : cents < 0 ? t("tu.low") : t("tu.high");
  const heard = freq ? freqToNote(toConcert(freq)) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="card p-5 sm:p-6">
        <div className="grid grid-cols-5 gap-2 sm:flex sm:flex-wrap">
          <button onClick={() => setMode("auto")} className={`chip min-w-0 justify-center whitespace-nowrap !rounded-xl !px-1 !py-2.5 sm:!px-4 ${mode === "auto" ? "!bg-gold !text-ink" : ""}`}>
            {t("tu.auto")}
          </button>
          {STRINGS.map((st, i) => (
            <button key={st.id} onClick={() => setMode(i)} aria-label={`${stringLabel(i, lang)} ${st.note}`} className={`chip min-w-0 justify-center whitespace-nowrap !rounded-xl !px-1 !py-2.5 sm:!px-4 ${mode === i ? "!text-ink" : ""}`} style={mode === i ? { background: st.color } : { borderColor: st.color + "66" }}>
              {tuned[i] && "✓ "}
              {stringLabel(i, lang)}
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-col items-center text-center">
          <div className="font-display text-6xl font-bold" style={{ color: s?.color ?? "#e2b45b" }}>
            {strIdx != null ? stringLabel(strIdx, lang) : "–"}
          </div>
          <div className="text-sm text-muted">
            {s ? t("tu.string", { n: s.note, hz: (440 * Math.pow(2, (noteToMidi(s.note) - 69) / 12) * (a4 / 440)).toFixed(1) }) : t("tu.noSound")}
          </div>
          <Gauge cents={cents} active={on} tolerance={5} size={380} />
          <div className={`text-base font-semibold ${cents != null && Math.abs(cents) <= 5 ? "text-teal" : "text-cream"}`}>{on ? status : t("tu.enableHint")}</div>
          <div className="mt-1 text-sm text-muted">
            {heard && freq ? `${t("tu.heard")}: ${noteName(heard.note, lang)} ${heard.note} · ${freq.toFixed(1)} Hz · ${cents != null ? (cents > 0 ? "+" : "") + cents + " " + t("x.cent") : ""}` : "\u00a0"}
          </div>
        </div>

        {/* Đồ thị cao độ */}
        <svg viewBox="0 0 360 80" className="mt-4 w-full rounded-xl bg-black/25">
          <rect x="0" y={40 - 4} width="360" height="8" fill="#5fb3a1" opacity=".2" />
          <line x1="0" x2="360" y1="40" y2="40" stroke="#5fb3a1" strokeOpacity=".6" />
          <polyline fill="none" stroke="#e2b45b" strokeWidth="2" points={history.map((v, i) => (v == null ? "" : `${i * 4},${40 - (v / 50) * 36}`)).filter(Boolean).join(" ")} />
        </svg>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {on ? (
            <button onClick={stop} className="btn btn-ghost">
              <Icon name="stop" className="h-4 w-4" /> {t("tu.disable")}
            </button>
          ) : (
            <button onClick={start} className="btn btn-gold">
              <Icon name="mic" className="h-4 w-4" /> {t("tu.enable")}
            </button>
          )}
          <label className="flex items-center gap-2 text-sm text-muted">
            {t("tu.a4")}
            <NumberField min={A4_MIN} max={A4_MAX} value={a4} onChange={changeA4} className="input !w-16 !px-2 !py-1 text-center" />
            Hz
          </label>
        </div>
        {err && <p className="mt-3 rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{err}</p>}
      </div>

      <div className="space-y-4">
        <div className="card p-5">
          <h3 className="font-display text-lg font-bold">{t("tu.refTitle")}</h3>
          <p className="mb-3 text-sm text-muted">{t("tu.refDesc")}</p>
          <div className="grid grid-cols-2 gap-2">
            {STRINGS.map((st, i) => (
              <button
                key={st.id}
                onClick={() => tone(st.note)}
                className="flex min-h-12 items-center justify-between rounded-xl px-3.5 py-2 text-left transition hover:scale-[1.03]"
                style={{ background: st.color + "26", border: `1px solid ${st.color}66` }}
              >
                <span className="font-display text-lg font-bold">
                  {stringLabel(i, lang)} <span className="text-xs font-normal text-muted">{st.note}</span>
                </span>
                <Icon name="volume" className="h-4 w-4 text-muted" />
              </button>
            ))}
          </div>
        </div>
        <div className="card flex justify-center p-3">
          <ViolinSvg className="h-64" vibrating={on && cents != null ? strIdx : null} />
        </div>
      </div>
    </div>
  );
}
