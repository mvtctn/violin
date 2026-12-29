"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

/** Chức năng cần tài khoản ở những trang khách vẫn nghe nhạc được. */
export type LockedFeature = "mic" | "mix" | "sound" | "transpose" | "xml";

const TXT = {
  vi: {
    mic: ["Chấm cao độ bằng micro", "Kéo đàn theo bài và xem từng nốt đúng hay lệch."],
    mix: ["Bật, tắt từng nhạc cụ", "Tắt violin mẫu để tự chơi giai điệu cùng piano, viola và cello."],
    sound: ["Chỉnh âm thanh", "Đổi phòng vang, bật tiếng gõ nhịp và chọn nguồn âm."],
    transpose: ["Đổi giọng", "Chuyển bài lên hoặc xuống tối đa 12 bán cung."],
    xml: ["Tải MusicXML", "Mở bản nhạc trong MuseScore, Finale hoặc Sibelius."],
    note: "Đăng nhập miễn phí để dùng. Bạn vẫn nghe được toàn bộ kho nhạc mà không cần tài khoản.",
    signIn: "Đăng nhập miễn phí",
    later: "Nghe tiếp",
  },
  en: {
    mic: ["Microphone scoring", "Play along and see which notes are in tune."],
    mix: ["Turn instruments on or off", "Mute the guide violin and play the melody with piano, viola, and cello."],
    sound: ["Sound settings", "Change the room, add a metronome click, and choose the sound source."],
    transpose: ["Transpose", "Move the piece up or down by up to 12 semitones."],
    xml: ["Download MusicXML", "Open the sheet in MuseScore, Finale, or Sibelius."],
    note: "Sign in free to use this. You can still listen to the whole library without an account.",
    signIn: "Sign in free",
    later: "Keep listening",
  },
} as const;

/** Mời đăng nhập khi khách bấm chức năng cần tài khoản. `next` là trang quay lại sau khi đăng nhập. */
export function SignInDialog({ feature, next, onClose }: { feature: LockedFeature; next: string; onClose: () => void }) {
  const t = useT();
  const x = TXT[useLang()];
  const cta = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    cta.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/65 p-4 backdrop-blur-xs" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-dialog-title"
        className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#17111d] p-5 text-[#F6EDDF] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="signin-dialog-title" className="font-display inline-flex items-center gap-2 text-lg font-bold text-[#EED9A4]">
            <Icon name="lock" className="h-4 w-4 shrink-0" /> {x[feature][0]}
          </h2>
          <button type="button" onClick={onClose} aria-label={t("e.close")} className="grid h-10 w-10 shrink-0 place-items-center text-muted hover:text-cream">
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-sm">{x[feature][1]}</p>
        <p className="mt-2 text-sm text-muted">{x.note}</p>
        <div className="btn-row mt-4 flex flex-wrap gap-2">
          <Link ref={cta} href={`/login?next=${encodeURIComponent(next)}`} className="btn btn-gold text-sm">
            {x.signIn}
          </Link>
          <button type="button" onClick={onClose} className="btn border border-white/20 text-sm">
            {x.later}
          </button>
        </div>
      </div>
    </div>
  );
}
