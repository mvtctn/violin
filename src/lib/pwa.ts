"use client";
import { useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** iPhone, iPod, iPad. iPad đời mới tự xưng là máy Mac nên phải nhìn thêm số điểm chạm. */
export function isIOS(nav: Pick<Navigator, "userAgent" | "platform" | "maxTouchPoints"> | undefined = typeof navigator === "undefined" ? undefined : navigator): boolean {
  return !!nav && (/iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1));
}

/** Đang chạy như ứng dụng đã cài, không có thanh địa chỉ và nút Quay lại của trình duyệt. */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/**
 * Cách cài trên máy này: `prompt` = trình duyệt có hộp thoại cài; `ios` = phải thêm bằng tay qua nút Chia sẻ;
 * `installed` = đang mở từ màn hình chính; `none` = trình duyệt không hỗ trợ.
 */
export type InstallWay = "prompt" | "ios" | "installed" | "none";

let saved: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

// Sự kiện chỉ bắn một lần và có thể tới trước khi giao diện chạy, nên bắt ngay khi tệp này được nạp
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    saved = e as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    saved = null;
    installed = true;
    notify();
  });
}

function way(): InstallWay {
  if (installed || isStandalone()) return "installed";
  if (saved) return "prompt";
  return isIOS() ? "ios" : "none";
}

export function useInstallWay(): InstallWay {
  return useSyncExternalStore(subscribe, way, () => "none" as const);
}

let guideOpen = false;
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};
export const useInstallGuide = () => useSyncExternalStore(subscribe, () => guideOpen, () => false);
export function closeInstallGuide() {
  guideOpen = false;
  notify();
}

/** Mở hộp thoại cài của trình duyệt, hoặc bảng hướng dẫn trên iPhone/iPad. */
export async function install(): Promise<void> {
  const e = saved;
  if (!e) {
    guideOpen = isIOS();
    return notify();
  }
  saved = null; // mỗi sự kiện chỉ dùng được một lần
  await e.prompt();
  await e.userChoice;
  notify();
}

/** Đang mở trong trình duyệt nhúng của ứng dụng khác, nơi không có mục "Thêm vào màn hình chính". */
export const inAppBrowser = () => /FBAN|FBAV|Instagram|Zalo|Line\/|TikTok|Messenger/i.test(navigator.userAgent);
