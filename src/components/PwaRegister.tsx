"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useLang, useT } from "@/lib/i18n-client";
import { ViolitMark } from "@/components/art/ViolitLogo";
import { install, isStandalone, useInstallWay } from "@/lib/pwa";
import { InstallGuide } from "./InstallGuide";

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID;
const CHECK_EVERY = 30 * 60_000;
/** Chỉ mời cài ở những trang đọc lướt, không chen vào lúc đang tập đàn. */
const INVITE_ON = ["/", "/dashboard", "/learn", "/giao-trinh"];
const LAZY_FAIL = /ChunkLoadError|Loading (CSS )?chunk|Failed to load chunk|dynamically imported module|Importing a module script failed/i;

const read = (store: "localStorage" | "sessionStorage", k: string) => {
  try {
    return window[store].getItem(k);
  } catch {
    return null;
  }
};
const write = (store: "localStorage" | "sessionStorage", k: string, v: string) => {
  try {
    window[store].setItem(k, v);
  } catch {
    /* chế độ riêng tư */
  }
};

const onNetwork = (f: () => void) => {
  window.addEventListener("online", f);
  window.addEventListener("offline", f);
  return () => {
    window.removeEventListener("online", f);
    window.removeEventListener("offline", f);
  };
};
const useOnline = () => useSyncExternalStore(onNetwork, () => navigator.onLine, () => true);

/** Hỏi một service worker xem nó thuộc bản nào. */
const buildOf = (sw: ServiceWorker) =>
  new Promise<string | null>((done) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = (e) => done(String(e.data));
    setTimeout(() => done(null), 2000);
    sw.postMessage({ type: "BUILD" }, [ch.port2]);
  });

/** Đăng ký service worker; trả về hàm chuyển sang bản mới khi có bản mới hơn trang đang mở. */
function useUpdate(): (() => void) | null {
  const [apply, setApply] = useState<(() => void) | null>(null);
  useEffect(() => {
    const reload = () => window.location.reload();
    // Ứng dụng mở lâu ngày rồi máy chủ lên bản mới: phần tải sau không còn tệp nữa, bấm nút không thấy gì xảy ra.
    // Chỉ mời tải lại chứ không tự tải, vì có thể đang thu âm dở.
    const onFail = (e: ErrorEvent | PromiseRejectionEvent) => {
      const err: unknown = "reason" in e ? e.reason : (e.error ?? e.message);
      const text = err instanceof Error ? `${err.name} ${err.message}` : String(err);
      if (navigator.onLine && LAZY_FAIL.test(text)) setApply((old) => old ?? reload);
    };
    window.addEventListener("error", onFail);
    window.addEventListener("unhandledrejection", onFail);

    let stop = () => {};
    let gone = false;
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      const found = async (sw: ServiceWorker) => {
        // Trang này đã là bản mới sẵn: cho service worker mới vào thay, không cần hỏi
        if ((await buildOf(sw)) === BUILD) return sw.postMessage({ type: "SKIP_WAITING" });
        if (gone) return;
        setApply(() => () => {
          navigator.serviceWorker.addEventListener("controllerchange", reload, { once: true });
          sw.postMessage({ type: "SKIP_WAITING" });
          setTimeout(reload, 3000); // phòng khi trình duyệt không báo
        });
      };
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => {
          if (gone) return;
          if (reg.waiting) void found(reg.waiting);
          const onFound = () => {
            const sw = reg.installing;
            sw?.addEventListener("statechange", () => {
              if (sw.state === "installed" && navigator.serviceWorker.controller) void found(sw);
            });
          };
          let last = Date.now();
          const onShow = () => {
            if (document.hidden || Date.now() - last < CHECK_EVERY) return;
            last = Date.now();
            reg.update().catch(() => undefined);
          };
          reg.addEventListener("updatefound", onFound);
          document.addEventListener("visibilitychange", onShow);
          stop = () => {
            reg.removeEventListener("updatefound", onFound);
            document.removeEventListener("visibilitychange", onShow);
          };
        })
        .catch(() => undefined);
    }
    return () => {
      gone = true;
      stop();
      window.removeEventListener("error", onFail);
      window.removeEventListener("unhandledrejection", onFail);
    };
  }, []);
  return apply;
}

/** Lời mời cài chỉ hiện từ lần ghé thứ hai và khi chưa từng bị đóng. */
function useInvite(): [boolean, () => void] {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let visits = Number(read("localStorage", "violit_visits")) || 0;
    if (!read("sessionStorage", "violit_visit")) {
      write("sessionStorage", "violit_visit", "1");
      write("localStorage", "violit_visits", String(++visits));
    }
    setShow(visits >= 2 && read("localStorage", "pwa-dismiss") !== "1");
  }, []);
  const close = () => {
    write("localStorage", "pwa-dismiss", "1");
    setShow(false);
  };
  return [show, close];
}

const BOX = "fixed inset-x-3 top-[calc(4.5rem+var(--sat))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-gold/30 bg-night p-3 shadow-2xl";

/** Mọi thứ của ứng dụng cài đặt: bản mới, mất mạng, lời mời cài, hướng dẫn cho iPhone/iPad. */
export function PwaRegister() {
  const t = useT();
  const en = useLang() === "en";
  const path = usePathname();
  const update = useUpdate();
  const [later, setLater] = useState(false);
  const online = useOnline();
  const way = useInstallWay();
  const [invite, closeInvite] = useInvite();

  // Đã cài thì xin trình duyệt đừng dọn mẫu đàn và bản thu chưa gửi
  useEffect(() => {
    if (isStandalone()) void navigator.storage?.persist?.().catch(() => undefined);
  }, []);

  const close = (onClick: () => void) => (
    <button type="button" aria-label={en ? "Close" : "Đóng"} className="grid h-10 w-10 shrink-0 place-items-center text-lg text-muted" onClick={onClick}>
      ×
    </button>
  );

  return (
    <>
      {!online ? (
        <p role="status" className="pointer-events-none fixed inset-x-0 top-[calc(4rem+var(--sat))] z-50 mx-auto w-fit max-w-[calc(100%-1.5rem)] rounded-full border border-rose/50 bg-night px-4 py-1.5 text-center text-xs font-semibold text-cream shadow-xl">
          {en ? "No connection. New progress can't be saved yet." : "Mất mạng. Tiến độ mới chưa lưu được."}
        </p>
      ) : update && !later ? (
        <div role="status" className={BOX}>
          <span className="flex-1 text-sm font-semibold">{en ? "A new version of Violit is ready." : "Violit có bản mới."}</span>
          <button type="button" className="btn btn-gold !px-4 !py-2 text-sm" onClick={update}>
            {en ? "Reload" : "Tải lại"}
          </button>
          {close(() => setLater(true))}
        </div>
      ) : invite && (way === "prompt" || way === "ios") && INVITE_ON.includes(path) ? (
        <div className={BOX}>
          <ViolitMark className="h-10 w-10 shrink-0" />
          <div className="flex-1 text-sm">
            <b>{t("pwa.install")}</b>
            <div className="text-muted">{t("pwa.desc")}</div>
          </div>
          <button type="button" className="btn btn-gold !px-4 !py-2 text-sm" onClick={() => void install()}>
            {t("pwa.btn")}
          </button>
          {close(closeInvite)}
        </div>
      ) : null}
      <InstallGuide />
    </>
  );
}
