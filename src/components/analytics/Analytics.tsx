"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { cleanPath } from "@/lib/analytics";
import { getConsent, onConsentChange, setConsent, startAnalytics, stopAnalytics, trackPageView } from "@/lib/analytics-client";
import { useLang } from "@/lib/i18n-client";

/** Google Analytics: chỉ tải sau khi người xem đồng ý. */
export function Analytics({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  const en = useLang() === "en";
  // Lúc render trên máy chủ chưa biết lựa chọn nên chưa hiện gì
  const consent = useSyncExternalStore(onConsentChange, getConsent, () => "unknown" as const);
  const tracked = cleanPath(pathname) !== null;
  const on = consent === "granted" && tracked;

  useEffect(() => {
    if (!on) return;
    startAnalytics(gaId);
    return stopAnalytics;
  }, [on, gaId]);

  useEffect(() => {
    if (!on) return;
    // Chờ Next cập nhật tiêu đề của trang mới
    const id = setTimeout(trackPageView, 250);
    return () => clearTimeout(id);
  }, [on, pathname]);

  if (on) return <Script id="ga4" src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />;
  if (consent !== null || !tracked) return null;

  return (
    <section
      aria-label={en ? "Analytics choice" : "Lựa chọn đo lường"}
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-lg rounded-2xl border border-gold/30 bg-night/95 p-4 shadow-2xl backdrop-blur xl:bottom-6"
    >
      <p className="text-sm leading-relaxed text-cream/90">
        {en
          ? "May we use Google Analytics to see which pages help learners? It sets cookies. We don't use it for ads or send your name, email, or recordings."
          : "Cho phép Violit dùng Google Analytics để biết trang nào hữu ích? Công cụ này có đặt cookie. Violit không dùng cho quảng cáo và không gửi tên, email hay bản ghi âm của bạn."}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setConsent("denied")} className="btn btn-ghost !py-2 text-sm">
          {en ? "Decline" : "Từ chối"}
        </button>
        <button type="button" onClick={() => setConsent("granted")} className="btn btn-ghost !py-2 text-sm">
          {en ? "Allow" : "Đồng ý"}
        </button>
      </div>
    </section>
  );
}

/** Mở lại câu hỏi để đổi lựa chọn. */
export function AnalyticsSettingsButton({ className = "" }: { className?: string }) {
  const en = useLang() === "en";
  return (
    <button type="button" onClick={() => setConsent(null)} className={className}>
      {en ? "Cookie settings" : "Cài đặt cookie"}
    </button>
  );
}
