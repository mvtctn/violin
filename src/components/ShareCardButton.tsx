"use client";
import { useState } from "react";
import { useLang } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";
import { SaveLink } from "@/components/SaveLink";

export function ShareCardButton({
  title,
  sharePath,
  imageUrl,
  downloadName,
  labelVi = "Chia sẻ thành tích",
  labelEn = "Share card",
}: {
  title: string;
  sharePath?: string;
  imageUrl: string;
  downloadName: string;
  labelVi?: string;
  labelEn?: string;
}) {
  const en = useLang() === "en";
  const [copied, setCopied] = useState(false);

  async function shareLink() {
    const fullUrl =
      typeof window !== "undefined"
        ? sharePath
          ? `${window.location.origin}${sharePath}`
          : window.location.href
        : "";
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url: fullUrl });
        return;
      } catch {
        /* fallback to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="btn-row flex flex-wrap items-center justify-center gap-2">
      {sharePath !== undefined && (
        <button type="button" onClick={shareLink} className="btn btn-ghost !py-1.5 text-xs">
          <Icon name="sparkle" className="h-3.5 w-3.5 text-gold" />
          {copied ? (en ? "Copied link!" : "Đã chép link!") : (en ? labelEn : labelVi)}
        </button>
      )}
      <SaveLink href={imageUrl} name={downloadName} className="btn btn-ghost !py-1.5 text-xs">
        {en ? "Download share card (PNG)" : "Tải ảnh chia sẻ (PNG)"}
      </SaveLink>
    </div>
  );
}
