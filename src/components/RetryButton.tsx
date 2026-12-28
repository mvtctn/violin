"use client";
import { useEffect } from "react";

const retry = () => (window.location.pathname === "/offline" ? window.location.replace("/dashboard") : window.location.reload());

/** Tải lại trang đang mở dở; có mạng trở lại thì tự tải. */
export function RetryButton({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);
  return (
    <button type="button" onClick={retry} className="btn btn-gold">
      {children}
    </button>
  );
}
