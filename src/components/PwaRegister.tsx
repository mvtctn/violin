"use client";
import { useEffect, useState } from "react";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Đăng ký service worker và hiện nút "Cài ứng dụng" khi trình duyệt cho phép. */
export function PwaRegister() {
  const t = useT();
  const lang = useLang();
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const on = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIPEvent);
    };
    window.addEventListener("beforeinstallprompt", on);
    setHidden(localStorage.getItem("pwa-dismiss") === "1");
    return () => window.removeEventListener("beforeinstallprompt", on);
  }, []);
  if (!evt || hidden) return null;
  return (
    <div className="fixed inset-x-3 bottom-20 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-gold/30 bg-night/95 p-3 shadow-2xl backdrop-blur lg:bottom-6">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold to-wood text-ink">
        <Icon name="violin" className="h-5 w-5" />
      </span>
      <div className="flex-1 text-sm">
        <b>{t("pwa.install")}</b>
        <div className="text-muted">{t("pwa.desc")}</div>
      </div>
      <button
        className="btn btn-gold !px-4 !py-2 text-sm"
        onClick={async () => {
          await evt.prompt();
          setEvt(null);
        }}
      >
        {t("pwa.btn")}
      </button>
      <button
        aria-label={lang === "en" ? "Close" : "Đóng"}
        className="px-1 text-muted"
        onClick={() => {
          localStorage.setItem("pwa-dismiss", "1");
          setHidden(true);
        }}
      >
        ×
      </button>
    </div>
  );
}
