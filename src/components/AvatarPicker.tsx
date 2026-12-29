"use client";
import { useRef, useState } from "react";
import { PRESET_AVATARS, presetAvatarDataUrl } from "@/lib/avatars";
import { useT } from "@/lib/i18n-client";

/** Cắt vuông & nén ảnh thành WebP 256px (≤ 60 KB) ngay trên trình duyệt, hoặc chọn avatar phẳng theo BRAND.md. */
export function AvatarPicker({
  value,
  displayName,
  onChange,
}: {
  value: string | null;
  displayName: string;
  onChange: (dataUrl: string | null) => void;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleFile = (file: File) => {
    setErr(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, sx, sy, size, size, 0, 0, 256, 256);
        let url = canvas.toDataURL("image/webp", 0.78);
        if (url.length > 58000) url = canvas.toDataURL("image/webp", 0.55);
        if (url.length > 60000) url = canvas.toDataURL("image/jpeg", 0.55);
        if (url.length > 61000) {
          setErr(t("pf.avatarTooLarge"));
          return;
        }
        onChange(url);
      };
      img.onerror = () => setErr(t("pf.avatarInvalid"));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#CFA55B]/60 bg-[#2A1B37]">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={displayName || "Avatar"} className="h-full w-full object-cover" />
        ) : (
          <span className="font-display text-2xl font-bold text-[#CFA55B]">
            {(displayName || "V").slice(0, 1).toUpperCase()}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-full border border-[#CFA55B]/50 bg-[#CFA55B]/15 px-3.5 py-1.5 text-xs font-semibold text-[#EED9A4] transition hover:bg-[#CFA55B]/25"
          >
            {t("pf.uploadAvatar")}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-muted hover:text-cream"
            >
              {t("pf.removeAvatar")}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_AVATARS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(presetAvatarDataUrl(p.id, displayName || "V"))}
              title={p.label}
              aria-label={p.label}
              className="h-10 w-10 rounded-full border border-white/25 md:h-7 md:w-7 transition hover:scale-105"
              style={{ backgroundColor: p.bg }}
            />
          ))}
        </div>
        {err && <p className="text-xs text-red-300">{err}</p>}
      </div>
    </div>
  );
}
