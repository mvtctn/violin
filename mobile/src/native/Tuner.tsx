import { useState } from "react";
import { Fingerboard } from "@/components/MusicArt";
import { NumberField } from "@/components/NumberField";
import { useTuner } from "@/components/audio/use-tuner";
import { A4_MAX, A4_MIN, toConcert } from "@/lib/audio/tuning";
import { useLang, useT } from "@/lib/i18n-client";
import { freqToNote, noteName, noteToMidi, STRINGS, stringLabel } from "@/lib/music";
import { Group, Row } from "../ui/List";
import { Gauge } from "./Gauge";

/** Màu của từng dây: Sol vàng, Rê hồng, La xanh, Mi kem. */
const TONE = ["text-gold", "text-rose", "text-teal", "text-cream"];

/** Lên dây: tên dây thật lớn và thước đo ở nửa trên, hướng dẫn nằm bên dưới. */
export function TunerScreen() {
  const t = useT();
  const lang = useLang();
  const en = lang === "en";
  const { on, mode, setMode, freq, cents, strIdx, tuned, err, a4, changeA4, tone, start, stop } = useTuner();
  const [open, setOpen] = useState<"tones" | "guide" | null>(null);
  const at = typeof mode === "number" ? mode : strIdx;
  const s = at != null ? STRINGS[at] : null;
  const ok = cents != null && Math.abs(cents) <= 5;
  const heard = freq ? freqToNote(toConcert(freq)) : null;
  const [head, tip] = !on
    ? [en ? "Ready to tune" : "Sẵn sàng lên dây", t("tu.enableHint")]
    : cents == null
      ? [en ? "Listening" : "Đang nghe", t("tu.idle")]
      : ok
        ? [en ? "In tune" : "Chuẩn rồi", en ? "Hold it, then move to the next string." : "Giữ nguyên, rồi sang dây kế tiếp."]
        : cents < 0
          ? [en ? "A little flat" : "Hơi thấp", en ? "Turn the fine tuner clockwise." : "Vặn vít theo chiều kim đồng hồ."]
          : [en ? "A little sharp" : "Hơi cao", en ? "Turn the fine tuner anticlockwise." : "Vặn vít ngược chiều kim đồng hồ."];
  const steps = [1, 2, 3, 4, 5, 6].map((n) => t(`tp.s${n}`).split("|"));
  return (
    <div>
      <div className="flex flex-col items-center text-center">
        <div className={`font-display font-bold ${ok ? "text-teal" : at != null ? TONE[at] : "text-muted"}`} style={{ fontSize: 96, lineHeight: "116px" }}>
          {at != null ? stringLabel(at, lang) : "–"}
        </div>
        <p className="text-muted tabular-nums">{s ? `${s.note}, ${(440 * Math.pow(2, (noteToMidi(s.note) - 69) / 12) * (a4 / 440)).toFixed(1)} Hz` : en ? "Four strings: G, D, A, E" : "Bốn dây: Sol, Rê, La, Mi"}</p>
        <div className="mt-5 flex w-full justify-center">
          <Gauge cents={cents} active={on} tolerance={5} size={364} />
        </div>
        <h2 className="mt-3 font-display text-2xl">{head}</h2>
        <p>{tip}</p>
        <p className="mt-1 text-sm text-muted tabular-nums">{on && heard && freq && cents != null ? `${noteName(heard.note, lang)} ${freq.toFixed(1)} Hz, ${cents > 0 ? "+" : ""}${cents} ${t("x.cent")}` : "\u00a0"}</p>
      </div>
      <div className="mt-3 flex justify-between" role="tablist">
        {(["auto", 0, 1, 2, 3] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} aria-label={m === "auto" ? t("tu.auto") : `${stringLabel(m, lang)} ${STRINGS[m].note}`} onClick={() => setMode(m)} className={`min-h-12 min-w-12 border-b-2 px-1 text-base ${mode === m ? "border-cream font-semibold text-cream" : "border-transparent font-medium text-muted"}`}>
            {m === "auto" ? t("tu.auto") : `${stringLabel(m, lang)}${tuned[m] ? " ✓" : ""}`}
          </button>
        ))}
      </div>
      <div className="mt-6 flex justify-center">
        <button type="button" onClick={on ? stop : () => void start()} className={`btn ${on ? "btn-ghost" : "btn-gold"}`}>
          {on ? t("tu.disable") : en ? "Turn on mic" : "Bật micro"}
        </button>
      </div>
      {err && (
        <p role="alert" className="mt-3 text-center text-sm text-red-300">
          {err}
        </p>
      )}
      <Group>
        <Row label={t("tu.refTitle")} value={open === "tones" ? (en ? "Hide" : "Ẩn") : undefined} onClick={() => setOpen(open === "tones" ? null : "tones")} />
        {open === "tones" && (
          <div className="grid grid-cols-4 gap-2 py-3">
            {STRINGS.map((st, i) => (
              <button key={st.id} type="button" onClick={() => tone(st.note)} aria-label={`${stringLabel(i, lang)} ${st.note}`} className="card flex min-h-14 flex-col items-center justify-center">
                <span className={`font-display text-2xl ${TONE[i]}`}>{stringLabel(i, lang)}</span>
                <span className="text-sm text-muted">{st.note}</span>
              </button>
            ))}
          </div>
        )}
        <Row label={en ? "How to tune" : "Cách lên dây"} value={open === "guide" ? (en ? "Hide" : "Ẩn") : undefined} onClick={() => setOpen(open === "guide" ? null : "guide")} />
        {open === "guide" && (
          <div className="py-4">
            <ol className="space-y-4">
              {steps.map(([title, desc], i) => (
                <li key={title} className="flex gap-4">
                  <span className="w-5 font-display text-2xl text-muted">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{title}</p>
                    <p className="text-sm text-muted">{desc}</p>
                  </div>
                </li>
              ))}
            </ol>
            <h3 className="mt-6 font-display text-xl">{t("tp.map")}</h3>
            <p className="mb-3 text-sm text-muted">{t("tp.mapDesc")}</p>
            <Fingerboard showMap className="w-full" />
          </div>
        )}
        <div className="flex min-h-14 items-center justify-between gap-3">
          <span className="font-medium">{en ? "Concert A" : "Tần số nốt La"}</span>
          <span className="flex items-center gap-2 text-sm text-muted">
            <NumberField min={A4_MIN} max={A4_MAX} value={a4} onChange={changeA4} className="input !w-20 !px-2 !py-1 text-center" />
            Hz
          </span>
        </div>
      </Group>
    </div>
  );
}
