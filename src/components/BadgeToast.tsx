"use client";
import { useEffect, useState } from "react";
import { badgesFor } from "@/content/localize";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

export function BadgeToast() {
  const lang = useLang();
  const t = useT();
  const [queue, setQueue] = useState<string[]>([]);
  useEffect(() => {
    const on = (e: Event) => setQueue((q) => [...q, ...((e as CustomEvent<string[]>).detail ?? [])]);
    window.addEventListener("violin:badges", on);
    return () => window.removeEventListener("violin:badges", on);
  }, []);
  useEffect(() => {
    if (!queue.length) return;
    const timer = setTimeout(() => setQueue((q) => q.slice(1)), 4200);
    return () => clearTimeout(timer);
  }, [queue]);
  const b = badgesFor(lang).find((x) => x.id === queue[0]);
  if (!b) return null;
  return (
    <div className="fixed inset-x-0 top-[calc(1.5rem+var(--sat))] z-50 flex justify-center px-4" key={b.id}>
      <div className="card animate-pop flex items-center gap-4 border-gold/40 bg-night/90 px-6 py-4 shadow-2xl">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-gold to-amber text-ink shadow-lg shadow-gold/40">
          <Icon name="trophy" className="h-7 w-7" />
        </div>
        <div>
          <div className="text-xs font-semibold tracking-widest text-gold uppercase">{t("badge.new")}</div>
          <div className="font-display text-xl">{b.title}</div>
          <div className="text-sm text-muted">{b.desc}</div>
        </div>
      </div>
    </div>
  );
}
