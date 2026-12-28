"use client";
import { useEffect } from "react";

/** Giữ màn hình sáng khi `on`: đang tập đàn thì hai tay bận, màn hình tắt là iOS ngắt luôn nhạc và micro. */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let off = false;
    const ask = () => {
      if (off || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      navigator.wakeLock.request("screen").then(
        (l) => {
          if (off) void l.release();
          else lock = l;
        },
        () => undefined, // máy đang tiết kiệm pin
      );
    };
    ask();
    // Trình duyệt tự nhả khi rời trang, quay lại phải xin lại
    document.addEventListener("visibilitychange", ask);
    return () => {
      off = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release().catch(() => undefined);
    };
  }, [on]);
}
