"use client";
import { useState } from "react";

export function ConfirmApp({ challenge, state, en }: { challenge: string; state: string; en: boolean }) {
  const [busy, setBusy] = useState(false);
  const [back, setBack] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function go() {
    setBusy(true);
    setFailed(false);
    const r = await fetch("/api/auth/app-code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ challenge }) }).catch(() => null);
    const code: string | undefined = r?.ok ? (await r.json().catch(() => null))?.code : undefined;
    setBusy(false);
    if (!code) return setFailed(true);
    const url = `violit://auth?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`;
    setBack(url);
    window.location.href = url;
  }

  return (
    <>
      {back ? (
        <a href={back} className="btn btn-gold mt-5 min-h-12 w-full">
          {en ? "Back to the app" : "Quay lại ứng dụng"}
        </a>
      ) : (
        <button type="button" onClick={go} disabled={busy} className="btn btn-gold mt-5 min-h-12 w-full">
          {en ? "Continue" : "Tiếp tục"}
        </button>
      )}
      {failed && (
        <p role="alert" className="mt-3 text-sm text-rose">
          {en ? "Could not sign in to the app. Try again." : "Chưa đăng nhập được vào ứng dụng. Hãy thử lại."}
        </p>
      )}
    </>
  );
}
