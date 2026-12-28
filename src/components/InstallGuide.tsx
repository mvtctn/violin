"use client";
import { useEffect } from "react";
import { closeInstallGuide, inAppBrowser, useInstallGuide } from "@/lib/pwa";
import { useLang } from "@/lib/i18n-client";
import { ViolitMark } from "@/components/art/ViolitLogo";

const ShareGlyph = () => (
  <svg viewBox="0 0 24 24" className="inline h-5 w-5 align-text-bottom text-gold" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2" />
  </svg>
);

/** Safari không cho trang web tự bật hộp thoại cài, nên chỉ từng bước cho người dùng iPhone/iPad. */
export function InstallGuide() {
  const open = useInstallGuide();
  const en = useLang() === "en";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeInstallGuide();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  const app = inAppBrowser();
  const title = en ? "Add Violit to your Home Screen" : "Thêm Violit vào màn hình chính";
  return (
    <div className="fixed inset-0 z-[70] grid items-end justify-items-center bg-black/65 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:items-center" onClick={closeInstallGuide}>
      <div role="dialog" aria-modal="true" aria-label={title} className="card w-full max-w-md p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <ViolitMark className="h-11 w-11 shrink-0" />
          <h2 className="text-lg">{title}</h2>
        </div>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed">
          {app && <li>{en ? "Open this page in Safari first. Apps like Facebook and Zalo can't install it." : "Mở trang này bằng Safari trước. Trình duyệt bên trong Facebook, Zalo… không cài được."}</li>}
          <li>
            {en ? "Tap Share " : "Bấm nút Chia sẻ "}
            <ShareGlyph />
            {en ? " in the browser toolbar. If you don't see it, look inside the ⋯ button." : " trên thanh công cụ. Không thấy thì bấm nút ⋯ rồi chọn Chia sẻ."}
          </li>
          <li>{en ? <>Scroll down and choose <b>Add to Home Screen</b>.</> : <>Kéo xuống và chọn <b>Thêm vào MH chính</b>.</>}</li>
          <li>{en ? <>Tap <b>Add</b>, then open Violit from its new icon and sign in once.</> : <>Bấm <b>Thêm</b>, rồi mở Violit từ biểu tượng mới và đăng nhập lại một lần.</>}</li>
        </ol>
        <button type="button" onClick={closeInstallGuide} className="btn btn-gold mt-5 w-full">
          {en ? "Got it" : "Đã hiểu"}
        </button>
      </div>
    </div>
  );
}
