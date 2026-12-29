"use client";
import type { Advice } from "@/lib/audio/advice";
import type { NoteResult } from "@/lib/audio/grade";
import { noteName, stringLabel } from "@/lib/music";
import type { Lang, TFn } from "@/i18n/dict";
import { useLang, useT } from "@/lib/i18n-client";
import type { Practice, RunReport as Report } from "./usePlayAlong";

export function adviceText(t: TFn, lang: Lang, a: Advice): string {
  const names = Object.fromEntries(Object.entries(a.notes ?? {}).map(([k, v]) => [k, noteName(v, lang)]));
  return t(a.key, { ...a.params, ...names, ...(a.string === undefined ? {} : { s: stringLabel(a.string, lang) }) });
}

/** Màu và ký hiệu của một nốt đã chấm, dùng chung cho khuông nhạc và bảng kết quả. */
export function noteMark(r: NoteResult | null | undefined): { color: string; sign: string } | null {
  if (!r || r.status === "skipped") return null;
  if (r.status === "good") return { color: "#5fb3a1", sign: "" };
  if (r.status === "sharp") return { color: "#e2b45b", sign: "↑" };
  if (r.status === "flat") return { color: "#e2b45b", sign: "↓" };
  return { color: "#e0675e", sign: r.status === "missed" ? "–" : "×" };
}

export function AdviceList({ advice }: { advice: Advice[] }) {
  const t = useT();
  const lang = useLang();
  if (!advice.length) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold text-gold">{t("rr.advice")}</h4>
      <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-cream/90">
        {advice.map((a, i) => (
          <li key={i}>{adviceText(t, lang, a)}</li>
        ))}
      </ol>
    </div>
  );
}

/** Kết quả một lượt chơi: điểm, lời khuyên, các ô cần tập lại và từng nốt. */
export function RunReport({ report, noteNames, practice, onPractice }: { report: Report; noteNames: string[]; practice: Practice | null; onPractice: (range: Practice | null) => void }) {
  const t = useT();
  const lang = useLang();
  const label = (r: NoteResult) =>
    r.status === "wrong" || r.status === "octave" || r.status === "missed" || r.status === "skipped"
      ? t(`rr.${r.status}`)
      : `${r.cents! > 0 ? "+" : ""}${r.cents} cent${r.onset === null ? "" : ` · ${r.onset > 0 ? "+" : ""}${Math.round(r.onset * 1000)} ms`}`;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { l: t("rr.total"), v: report.score, c: "text-gold" },
          { l: t("rr.pitch"), v: report.score === null ? null : report.pitch, c: "text-teal" },
          { l: t("rr.rhythm"), v: report.rhythm, c: "text-rose" },
        ].map((x) => (
          <div key={x.l} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
            <div className={`font-display text-2xl font-bold tabular-nums ${x.c}`}>{x.v === null ? "–" : `${x.v}%`}</div>
            <div className="text-[11px] text-muted">{x.l}</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">
        {t("mic.level")}: {t(`mic.${report.level}`)} · {t(`mic.${report.level}Hint`)}
        {report.offset > 0.03 && ` ${t("rr.offset", { ms: Math.round(report.offset * 1000) })}`}
      </p>

      <AdviceList advice={report.advice} />

      {((report.weak.length > 0 && !report.advice.some((a) => a.key === "adv.noSound")) || practice) && (
        <div>
          {report.weak.length > 0 && <h4 className="text-sm font-semibold text-gold">{t("rr.weak")}</h4>}
          <div className="btn-row mt-1.5 flex flex-wrap gap-2">
            {practice && (
              <button type="button" onClick={() => onPractice(null)} className="btn btn-ghost !px-3 !py-2 text-xs">
                {t("rr.full")}
              </button>
            )}
            {!report.advice.some((a) => a.key === "adv.noSound") && report.weak.map((w) => (
              <button key={w.from} type="button" onClick={() => onPractice({ from: w.from, to: w.to })} className="btn btn-gold !px-3 !py-2 text-xs">
                {barsText(t, w)} · {w.score}%
              </button>
            ))}
          </div>
          {!practice && report.weak.length > 0 && <p className="mt-1.5 text-xs text-muted">{t("rr.weakHint")}</p>}
        </div>
      )}

      <details className="text-xs">
        <summary className="cursor-pointer py-1 text-muted hover:text-cream">{t("rr.notes", { n: report.notes.filter((r) => r.status !== "skipped").length })}</summary>
        <ul className="mt-2 grid max-h-56 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
          {report.notes.map((r, i) => {
            const m = noteMark(r);
            return (
              <li key={i} className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] font-bold text-[#171020]" style={{ background: m?.color ?? "rgba(150,140,130,.5)" }} aria-hidden>
                  {m?.sign}
                </span>
                <b>{noteNames[i] ? noteName(noteNames[i], lang) : ""}</b>
                <span className="text-muted tabular-nums">{label(r)}</span>
              </li>
            );
          })}
        </ul>
      </details>
    </div>
  );
}

export function barsText(t: TFn, r: Practice): string {
  return r.from === r.to ? t("rr.bar", { a: r.from + 1 }) : t("rr.bars", { a: r.from + 1, b: r.to + 1 });
}
