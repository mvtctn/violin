"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { establishServerSession, loadVibeAuth, vibeAuth } from "@/lib/vibeauth-client";
import { trackThen } from "@/lib/analytics-client";
import { useT } from "@/lib/i18n-client";
import { isReviewEmail } from "@/lib/review-login";
import { safeNext } from "@/lib/safe-next";

/** Đăng nhập Google rời khỏi trang và có thể quay về thiếu `?next=`, nên ghi nhớ tạm trong tab này. */
const NEXT_KEY = "violit_login_next";

function rememberNext(next: string | null) {
  try {
    if (next) sessionStorage.setItem(NEXT_KEY, next);
    else sessionStorage.removeItem(NEXT_KEY);
  } catch {
    /* trình duyệt chặn lưu trữ: vẫn còn ?next= trên địa chỉ */
  }
}

function takeRememberedNext(): string | null {
  try {
    const v = sessionStorage.getItem(NEXT_KEY);
    sessionStorage.removeItem(NEXT_KEY);
    return safeNext(v);
  } catch {
    return null;
  }
}

export function LoginForm({ next = null, apple = false, problem = null }: { next?: string | null; apple?: boolean; problem?: "lg.appleErr" | "lg.signupsClosed" | null }) {
  const router = useRouter();
  const t = useT();
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(problem && t(problem));
  const inited = useRef(false);

  const finish = useCallback(async () => {
    const res = await establishServerSession();
    if (res === "ok" || res === "created") {
      await trackThen(res === "created" ? "sign_up" : "login");
      const remembered = takeRememberedNext();
      router.replace(next ?? remembered ?? "/dashboard");
      router.refresh();
    } else setError(t(res === "signups_closed" ? "lg.signupsClosed" : "lg.sessionErr"));
  }, [router, t, next]);

  const review = isReviewEmail(email);
  const reviewLogin = async () => {
    const r = await fetch("/api/auth/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code.trim() }) });
    if (!r.ok) throw new Error("review");
    router.replace(next ?? takeRememberedNext() ?? "/dashboard");
    router.refresh();
  };

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(t(e instanceof Error && e.message === "lg.loadErr" ? "lg.loadErr" : "c.errGeneric"));
    } finally {
      setBusy(false);
    }
  }

  const onLoad = useCallback(() => {
    if (inited.current || typeof window === "undefined" || !window.VibeAuth) return;
    inited.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.has("logged_out")) {
      const hasOAuthReturn =
        params.has("code") ||
        params.has("token") ||
        params.has("access_token") ||
        params.has("vibeauth") ||
        window.location.hash.includes("access_token");
      params.delete("logged_out");
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
      if (!hasOAuthReturn) {
        vibeAuth().signOut().catch(() => undefined);
        return;
      }
    }
    vibeAuth()
      .getUser()
      .then((u) => (u ? finish() : undefined))
      .catch(() => undefined);
  }, [finish]);

  // Nút bấm được ngay khi trang chạy, không đợi script: script tải hỏng thì bấm nút là tải lại
  useEffect(() => {
    let gone = false;
    setReady(true);
    loadVibeAuth().then(
      () => !gone && onLoad(),
      () => undefined,
    );
    return () => {
      gone = true;
    };
  }, [onLoad]);

  /** Script đăng nhập, tải lại nếu lần trước hỏng. */
  const service = async () => {
    const api = await loadVibeAuth().catch(() => null);
    if (!api) throw new Error("lg.loadErr");
    onLoad();
    return api;
  };

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={!ready || busy}
        onClick={() =>
          run(async () => {
            const url = new URL(window.location.href);
            if (url.searchParams.has("logged_out")) {
              url.searchParams.delete("logged_out");
              window.history.replaceState({}, "", url.pathname + url.search + url.hash);
            }
            rememberNext(next);
            await (await service()).signInWithGoogle();
          })
        }
        className="btn min-h-12 w-full border border-black/10 bg-white text-[#1f1f1f] hover:bg-white/90"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {t("lg.google")}
      </button>
      {apple && (
        // Thẻ <a> thường: đây là đường dẫn máy chủ chuyển sang Apple, không phải trang của ứng dụng
        <a href={`/api/auth/apple/start${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="btn min-h-12 w-full border border-black/10 bg-white text-[#1f1f1f] hover:bg-white/90">
          <svg width="18" height="18" viewBox="0 0 384 512" fill="currentColor" aria-hidden>
            <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
          </svg>
          {t("lg.apple")}
        </a>
      )}
      <div className="flex items-center gap-3 py-1 text-xs text-muted">
        <span className="h-px flex-1 bg-white/10" /> {t("lg.or")} <span className="h-px flex-1 bg-white/10" />
      </div>
      {step === "email" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              if (!review) await (await service()).sendOtp(email.trim());
              setStep("code");
            });
          }}
        >
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input min-h-12" />
          <button type="submit" disabled={!ready || busy} className="btn btn-gold min-h-12 w-full">
            {busy ? t("lg.sending") : t("lg.send")}
          </button>
        </form>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              if (review) return reviewLogin();
              await (await service()).verifyOtp(email.trim(), code.trim());
              await finish();
            });
          }}
        >
          <p className="text-sm text-muted">{t("lg.sent", { e: email })}</p>
          <input {...(review ? { maxLength: 100 } : { inputMode: "numeric" as const, pattern: "\\d{6}", maxLength: 6 })} required autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} className="input text-center text-2xl font-bold tracking-[0.5em]" />
          <button type="submit" disabled={busy} className="btn btn-gold min-h-12 w-full">
            {busy ? t("lg.checking") : t("lg.signIn")}
          </button>
          <button type="button" onClick={() => setStep("email")} className="text-sm text-muted hover:text-cream">
            {t("lg.change")}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}
