"use client";
import { DEFAULT_STYLE, TECHNIQUES, type StringPart, type Style, type Technique } from "@/lib/audio/expression";
import { useT } from "@/lib/i18n-client";

const PARTS: readonly StringPart[] = ["violin", "viola", "cello"];

/** Chọn vibrato và kỹ thuật của từng bè đàn dây trong hòa tấu. */
export function StylePanel({ style, onChange }: { style: Style; onChange: (patch: Partial<Style>) => void }) {
  const t = useT();
  const name = (k: StringPart) => (k === "violin" ? "Violin" : t(`pa.${k}`));
  const changed = (Object.keys(DEFAULT_STYLE) as (keyof Style)[]).some((k) => style[k] !== DEFAULT_STYLE[k]);
  return (
    <div className="space-y-2 border-t border-white/10 pt-2.5">
      <div className="flex min-h-6 items-center justify-between">
        <span className="font-semibold text-cream">{t("pa.style")}</span>
        <button type="button" disabled={!changed} onClick={() => onChange(DEFAULT_STYLE)} className={`text-[11px] font-medium text-gold ${changed ? "" : "opacity-40"}`}>
          {t("pa.styleReset")}
        </button>
      </div>
      <div className="text-muted">{t("pa.vibrato")}</div>
      <div className="grid grid-cols-4 gap-1" role="group" aria-label={t("pa.vibrato")}>
        {([0, 1, 2, 3] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={style.vibrato === v}
            onClick={() => onChange({ vibrato: v })}
            className={`min-h-9 rounded-lg px-1 text-[11px] font-semibold ${style.vibrato === v ? "bg-[#CFA55B] text-[#171020]" : "bg-[#171020] text-muted"}`}
          >
            {t(`pa.vib${v}`)}
          </button>
        ))}
      </div>
      {PARTS.map((k) => (
        <label key={k} className="grid grid-cols-[1fr_auto] items-center gap-2">
          <span className="text-muted">{name(k)}</span>
          <select
            value={style[k]}
            aria-label={`${name(k)} – ${t("pa.style")}`}
            onChange={(e) => onChange({ [k]: e.target.value as Technique })}
            className="rounded-lg border border-white/15 bg-night px-2 py-1.5 text-xs text-cream"
          >
            {TECHNIQUES.map((x) => (
              <option key={x} value={x}>
                {t(`pa.${x}`)}
              </option>
            ))}
          </select>
        </label>
      ))}
      {(["slides", "mute"] as const).map((k) => (
        <label key={k} className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
          <span>{t(k === "mute" ? "pa.sordino" : "pa.slides")}</span>
          <input type="checkbox" checked={style[k]} onChange={() => onChange({ [k]: !style[k] })} className="accent-[#5fb3a1]" />
        </label>
      ))}
    </div>
  );
}
