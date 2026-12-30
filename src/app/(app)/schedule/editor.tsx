"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

type Item = { weekday: number; time: string; minutes: number; focus: string };
const ORDER = [1, 2, 3, 4, 5, 6, 0];

export function ScheduleEditor({ initial }: { initial: Item[] }) {
  const t = useT();
  const lang = useLang();
  const wdShort = t("s.wdShort").split(",");
  const wdLong = t("s.wdLong").split(",");
  const [items, setItems] = useState<Item[]>(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Item>({ weekday: 1, time: "19:30", minutes: 20, focus: "" });

  function quick(days: number[], time: string, minutes: number) {
    setItems(days.map((d) => ({ weekday: d, time, minutes, focus: "" })));
  }
  async function save() {
    setBusy(true);
    try {
      await api("/api/schedule", "PUT", { items });
      setMsg(t("s.saved"));
    } catch {
      setMsg(t("s.saveErr"));
    } finally {
      setBusy(false);
    }
  }
  const total = items.reduce((s, i) => s + i.minutes, 0);
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold sm:text-xl">{t("s.weekly")}</h2>
        <span className="chip">{t("s.total", { n: total })}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <span className="w-full text-muted sm:w-auto">{t("s.quick")}</span>
        <button className="chip !px-3 !py-1.5 hover:bg-white/15" onClick={() => quick([1, 3, 5], "19:30", 20)}>
          {t("s.q3")}
        </button>
        <button className="chip !px-3 !py-1.5 hover:bg-white/15" onClick={() => quick([1, 2, 3, 4, 5], "20:00", 15)}>
          {t("s.qWeekday")}
        </button>
        <button className="chip !px-3 !py-1.5 hover:bg-white/15" onClick={() => quick([0, 1, 2, 3, 4, 5, 6], "07:00", 15)}>
          {t("s.qMorning")}
        </button>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1 sm:gap-3">
        {ORDER.map((d) => (
          <div key={d} className="min-h-24 rounded-xl bg-white/5 p-1 sm:p-2">
            <div className="mb-2 text-center text-xs font-bold text-gold">{wdShort[d]}</div>
            {items
              .map((it, idx) => ({ it, idx }))
              .filter((x) => x.it.weekday === d)
              .sort((a, b) => a.it.time.localeCompare(b.it.time))
              .map(({ it, idx }) => (
                <div key={idx} className="mb-1 flex flex-col items-center rounded-lg bg-gold/20 pt-1.5 text-center text-[11px] sm:text-xs">
                  <div className="font-bold whitespace-nowrap tabular-nums">{it.time}</div>
                  <div className="text-cream/80">{it.minutes}′</div>
                  {it.focus && <div className="hidden truncate text-cream/70 sm:block">{it.focus}</div>}
                  <button onClick={() => setItems(items.filter((_, j) => j !== idx))} className="grid h-7 w-full place-items-center text-cream/60 hover:text-red-300" aria-label={t("p.delete")}>
                    <Icon name="x" className="h-3 w-3" />
                  </button>
                </div>
              ))}
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-[1.15fr_0.85fr_1fr] gap-2">
        <select value={draft.weekday} onChange={(e) => setDraft({ ...draft, weekday: Number(e.target.value) })} className="input !px-3 text-sm">
          {ORDER.map((d) => (
            <option key={d} value={d}>
              {wdLong[d]}
            </option>
          ))}
        </select>
        <input type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} className="input !px-3 text-sm" />
        <select value={draft.minutes} onChange={(e) => setDraft({ ...draft, minutes: Number(e.target.value) })} className="input !px-3 text-sm">
          {[10, 15, 20, 30, 45, 60, 90].map((m) => (
            <option key={m} value={m}>
              {t("s.minutesOpt", { n: m })}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input value={draft.focus} onChange={(e) => setDraft({ ...draft, focus: e.target.value.slice(0, 80) })} placeholder={t("s.focusPh")} className="input min-w-0 flex-1 !px-3 text-sm" />
        <button onClick={() => items.length < 21 && setItems([...items, draft])} className="btn btn-ghost shrink-0">
          <Icon name="plus" className="h-4 w-4" /> {t("s.add")}
        </button>
      </div>

      <div className="btn-row mt-5 flex flex-wrap items-center gap-2">
        <button onClick={save} disabled={busy} className="btn btn-gold">
          {busy ? t("c.saving") : t("s.save")}
        </button>
        <a href={`/api/schedule/ics?lang=${lang}`} className="btn btn-ghost">
          {t("s.ics")}
        </a>
      </div>
      {msg && <p className="mt-2 text-sm text-teal">{msg}</p>}
      <p className="mt-2 text-xs text-muted">{t("s.icsNote")}</p>
    </div>
  );
}
