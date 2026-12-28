"use client";
import { install, useInstallWay } from "@/lib/pwa";

/** Nút cài ứng dụng; tự ẩn khi đã cài hoặc trình duyệt không cài được. Trên iPhone/iPad thì mở hướng dẫn. */
export function InstallButton({ children, className, onDone }: { children: React.ReactNode; className?: string; onDone?: () => void }) {
  const way = useInstallWay();
  if (way === "none" || way === "installed") return null;
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        void install();
        onDone?.();
      }}
    >
      {children}
    </button>
  );
}
