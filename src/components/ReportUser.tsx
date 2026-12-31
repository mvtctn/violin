"use client";
import { useState } from "react";
import { useLang } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

const REASONS = [
  ["Harassment or bullying", "Quấy rối, bắt nạt"],
  ["Hateful or violent content", "Nội dung thù ghét, bạo lực"],
  ["Sexual content", "Nội dung tình dục"],
  ["Spam or scam", "Rác hoặc lừa đảo"],
  ["Something else", "Lý do khác"],
] as const;

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then((r) => r.ok)
    .catch(() => false);

type Props = {
  /** Báo cáo cái gì: một bình luận, một người, hoặc bảng xếp hạng (người dùng tự ghi tên). */
  target: { type: "comment" | "profile"; id: string };
  label?: string;
  /** Tên hiện trong tiêu đề. */
  name?: string;
};

/** Nút báo cáo nội dung hoặc người dùng. */
export function ReportButton({ target, name, label }: Props) {
  const en = useLang() === "en";
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(0);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">("idle");
  const needNote = !name;
  const send = async () => {
    setState("busy");
    setState((await post("/api/reports", { targetType: target.type, targetId: target.id, reason: [REASONS[reason][0], note.trim()].filter(Boolean).join(": ") })) ? "ok" : "err");
  };
  return (
    <>
      <button type="button" onClick={() => { setState("idle"); setOpen(true); }} className="inline-flex min-h-9 items-center text-xs text-muted underline underline-offset-4">
        {label ?? (en ? "Report" : "Báo cáo")}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-xs" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-3 rounded-3xl border border-white/15 bg-[#2A1B37] p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-cream">{name ? (en ? `Report ${name}` : `Báo cáo ${name}`) : en ? "Report a name" : "Báo cáo một tên"}</h3>
              <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted hover:text-cream" aria-label={en ? "Close" : "Đóng"}>
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
            {state === "ok" ? (
              <p className="text-sm text-[#5FB3A1]">{en ? "Thank you. We will review your report." : "Cảm ơn bạn. Violit sẽ xem báo cáo này."}</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {REASONS.map((r, i) => (
                    <button key={r[0]} type="button" aria-pressed={reason === i} onClick={() => setReason(i)} className={`rounded-full px-3 py-2 text-xs font-semibold ${reason === i ? "bg-[#CFA55B] text-[#171020]" : "bg-[#171020] text-muted"}`}>
                      {r[en ? 0 : 1]}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  maxLength={250}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={needNote ? (en ? "Which name, and what is wrong?" : "Tên nào, có vấn đề gì?") : en ? "More details (optional)" : "Mô tả thêm (không bắt buộc)"}
                  className="input w-full bg-[#171020] text-sm"
                />
                {state === "err" && <p className="text-xs text-red-300">{en ? "Could not send, please try again." : "Chưa gửi được, vui lòng thử lại."}</p>}
                <div className="flex justify-end">
                  <button type="button" disabled={state === "busy" || (needNote && note.trim().length < 2)} onClick={() => void send()} className="btn btn-gold">
                    {state === "busy" ? (en ? "Sending..." : "Đang gửi...") : en ? "Send report" : "Gửi báo cáo"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** Nút chặn hoặc bỏ chặn một người. Chặn phải bấm hai lần để không lỡ tay. */
export function BlockButton({ userId, blocked, onChange }: { userId: string; blocked: boolean; onChange: () => void }) {
  const en = useLang() === "en";
  const [sure, setSure] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "err">("idle");
  const run = async () => {
    if (!blocked && !sure) return setSure(true);
    setState("busy");
    const ok = await post("/api/blocks", { userId, blocked: !blocked });
    setState(ok ? "idle" : "err");
    setSure(false);
    if (ok) onChange();
  };
  return (
    <button type="button" disabled={state === "busy"} onClick={() => void run()} className={`inline-flex min-h-9 items-center text-xs underline underline-offset-4 ${sure || state === "err" ? "text-red-300" : "text-muted"}`}>
      {state === "err" ? (en ? "Try again" : "Thử lại") : blocked ? (en ? "Unblock" : "Bỏ chặn") : sure ? (en ? "Tap again to block" : "Bấm lần nữa để chặn") : en ? "Block" : "Chặn"}
    </button>
  );
}
