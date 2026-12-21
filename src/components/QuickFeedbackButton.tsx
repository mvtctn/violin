"use client";
import { useState } from "react";
import { useLang } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

export function QuickFeedbackButton() {
  const lang = useLang();
  const en = lang === "en";
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"idle" | "ok" | "err">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (text.trim().length < 5) return;
    setBusy(true);
    setStatus("idle");
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "profile",
          targetId: "app_feedback",
          reason: `[Feedback] ${text.trim().slice(0, 380)}`,
        }),
      });
      if (!res.ok) throw new Error("failed");
      setText("");
      setStatus("ok");
      setTimeout(() => {
        setOpen(false);
        setStatus("idle");
      }, 1500);
    } catch {
      setStatus("err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-cream/85 transition hover:border-gold/50 hover:text-gold"
      >
        <Icon name="sparkle" className="h-3.5 w-3.5 text-gold" />
        {en ? "Quick feedback" : "Góp ý nhanh"}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-xs" onClick={() => setOpen(false)}>
          <form
            onSubmit={submit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-3xl border border-white/15 bg-[#2A1B37] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-cream">
                {en ? "Send quick feedback (30s)" : "Góp ý nhanh cho Violit (30s)"}
              </h3>
              <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted hover:text-cream" aria-label="Close">
                ✕
              </button>
            </div>
            <p className="text-xs text-muted">
              {en
                ? "Found a bug, audio issue, or missing lesson? Tell us directly."
                : "Bạn gặp lỗi âm thanh, khó dùng chỗ nào, hay muốn thêm bài nào? Nhắn trực tiếp cho đội phát triển."}
            </p>
            <textarea
              required
              minLength={5}
              maxLength={380}
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={en ? "Your feedback..." : "Ví dụ: Tuner khó bắt dây G trên iPhone..."}
              className="input w-full bg-[#171020] text-sm"
            />
            {status === "ok" && (
              <p className="text-xs text-[#5FB3A1]">{en ? "Thank you! Feedback received." : "Cảm ơn bạn! Đã ghi nhận góp ý."}</p>
            )}
            {status === "err" && (
              <p className="text-xs text-red-300">{en ? "Could not send, please try again." : "Chưa gửi được, vui lòng thử lại."}</p>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost !py-1.5 text-xs">
                {en ? "Cancel" : "Hủy"}
              </button>
              <button type="submit" disabled={busy || text.trim().length < 5} className="btn btn-gold !py-1.5 text-xs">
                {busy ? (en ? "Sending..." : "Đang gửi...") : (en ? "Send" : "Gửi góp ý")}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
