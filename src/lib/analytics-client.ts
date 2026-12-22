"use client";
import { cleanPath, cleanReferrer, cleanSearch } from "./analytics";

export type Consent = "granted" | "denied";
type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } & Record<`ga-disable-${string}`, boolean>;

const STORE = "violit_analytics";
const listeners = new Set<() => void>();
const win = () => window as unknown as GtagWindow;

/** Mã đo đang chạy; null khi chưa đồng ý, trang không đo, hoặc tài khoản trẻ em. */
let activeId: string | null = null;
let configuredId: string | null = null;
/** Dùng khi trình duyệt chặn localStorage: lựa chọn vẫn có hiệu lực đến khi đóng trang. */
let memory: Consent | null = null;

export function getConsent(): Consent | null {
  try {
    const v = localStorage.getItem(STORE);
    return v === "granted" || v === "denied" ? v : memory;
  } catch {
    return memory;
  }
}

export function setConsent(v: Consent | null) {
  memory = v;
  try {
    if (v) localStorage.setItem(STORE, v);
    else localStorage.removeItem(STORE);
  } catch {
    /* giữ trong bộ nhớ */
  }
  if (v !== "granted") {
    for (const c of document.cookie.split(";")) {
      const name = c.split("=")[0].trim();
      if (/^_ga(_|$)/.test(name)) document.cookie = `${name}=; Max-Age=0; Path=/`;
    }
  }
  listeners.forEach((f) => f());
}

export function onConsentChange(f: () => void) {
  listeners.add(f);
  window.addEventListener("storage", f);
  return () => {
    listeners.delete(f);
    window.removeEventListener("storage", f);
  };
}

export function startAnalytics(id: string) {
  const w = win();
  w[`ga-disable-${id}`] = false;
  activeId = id;
  if (configuredId === id) return;
  configuredId = id;
  w.dataLayer ??= [];
  // gtag.js chỉ hiểu đối tượng `arguments`, không hiểu mảng thường
  w.gtag ??= function gtag() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
  w.gtag("js", new Date());
  setPage();
  w.gtag("config", id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // Cookie chỉ thuộc tên miền này, không dùng chung với ứng dụng khác trên vigebit.app
    cookie_domain: "none",
  });
}

export function stopAnalytics() {
  if (activeId) win()[`ga-disable-${activeId}`] = true;
  activeId = null;
}

/** Ghi đè địa chỉ mặc định, để mọi sự kiện sau đó đều dùng địa chỉ đã bỏ mã riêng. */
function setPage() {
  const { pathname, search, origin } = window.location;
  const path = cleanPath(pathname) ?? "/";
  win().gtag?.("set", {
    page_location: origin + path + cleanSearch(search),
    page_referrer: cleanReferrer(document.referrer, origin),
    page_title: path === pathname ? document.title : path,
  });
}

export function trackPageView() {
  if (!activeId) return;
  setPage();
  win().gtag?.("event", "page_view");
}

export function track(event: string, params: Record<string, string | number | boolean> = {}) {
  if (activeId) win().gtag?.("event", event, params);
}

/** Gửi sự kiện rồi mới đi tiếp; không chờ quá 0,8 giây khi Google bị chặn. */
export function trackThen(event: string, params: Record<string, string | number | boolean> = {}): Promise<void> {
  if (!activeId) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 800);
    win().gtag?.("event", event, {
      ...params,
      event_callback: () => {
        clearTimeout(timer);
        resolve();
      },
    });
  });
}
