"use client";
import { useEffect, useRef, useState } from "react";
import type { Notice } from "@/lib/notices";
import { useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

const STORE = "violit_seen_notices";

function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Banner và thông báo từ quản trị viên. Đóng rồi thì không hiện lại trên máy này. */
export function NoticeBar({ items, floating = false }: { items: Notice[]; floating?: boolean }) {
  const t = useT();
  const [seen, setSeen] = useState<string[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setSeen(readSeen()), []);
  const shown = seen ? items.filter((n) => !seen.includes(n.id)) : [];
  const visible = shown.length > 0;

  // Trang Hòa tấu cao đúng bằng màn hình: báo chiều cao thanh này để trang tự trừ đi
  useEffect(() => {
    const el = box.current;
    if (!el || floating) return;
    const root = document.documentElement.style;
    const ro = new ResizeObserver(() => root.setProperty("--notice-h", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty("--notice-h");
    };
  }, [visible, floating]);

  if (!visible) return null;
  const close = (id: string) => {
    const next = [...readSeen().filter((x) => x !== id), id].slice(-50);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      /* chế độ riêng tư: chỉ ẩn trong lần mở này */
    }
    setSeen((s) => [...(s ?? []), id]);
  };
  return (
    <div
      ref={box}
      role="status"
      className={floating ? "fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-2xl space-y-2" : "mx-auto w-full max-w-7xl space-y-2 px-3.5 pt-3 sm:px-6 md:px-8 xl:px-10"}
    >
      {shown.map((n) => (
        <div
          key={n.id}
          className={`flex items-start gap-3 rounded-2xl border px-4 py-2.5 text-sm ${floating ? "bg-ink shadow-xl" : ""} ${n.level === "warn" ? "border-rose/50 bg-rose/10" : "border-gold/40 bg-gold/10"}`}
          style={floating ? { backgroundColor: "var(--color-ink)" } : undefined}
        >
          <Icon name="bell" className={`mt-0.5 h-4 w-4 shrink-0 ${n.level === "warn" ? "text-rose" : "text-gold"}`} />
          <p className="min-w-0 flex-1 break-words text-cream">
            {n.title && <b className="mr-1.5">{n.title}</b>}
            {n.text}
          </p>
          <button type="button" onClick={() => close(n.id)} aria-label={t("nt.close")} className="-my-1.5 -mr-2 grid h-9 w-9 shrink-0 place-items-center text-lg leading-none text-muted hover:text-cream">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
