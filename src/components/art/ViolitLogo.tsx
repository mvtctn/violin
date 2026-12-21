import {
  COLORS,
  lockupHeaderSvg,
  lockupHorizontalSvg,
  lockupStackedSvg,
  markSvg,
  wordmarkSvg,
  type MarkTone,
} from "@/lib/brand";

/** Biểu trưng Violit phẳng theo BRAND.md (không gradient, không bóng đổ). */
export function ViolitMark({
  tone = "dark",
  className = "h-9 w-9",
}: {
  tone?: MarkTone;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label="Violit"
      className={`inline-flex shrink-0 items-center justify-center [&>svg]:h-full [&>svg]:w-full ${className}`}
      dangerouslySetInnerHTML={{ __html: markSvg(tone) }}
    />
  );
}

/** Wordmark VIOLIT dựng hoàn toàn bằng path hình học (không phụ thuộc font, không gradient). */
export function ViolitWordmark({
  onLight = false,
  className = "h-6 w-auto",
}: {
  onLight?: boolean;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label="Violit"
      className={`inline-flex shrink-0 items-center [&>svg]:h-full [&>svg]:w-auto ${className}`}
      dangerouslySetInnerHTML={{ __html: wordmarkSvg(onLight ? COLORS.night : COLORS.cream) }}
    />
  );
}

/** Lockup đầy đủ: header (ngang gọn) | horizontal (kèm VIOLIN ACADEMY) | stacked (dọc). */
export function ViolitLockup({
  variant = "header",
  onLight = false,
  className = "h-9 w-auto",
}: {
  variant?: "header" | "horizontal" | "stacked";
  onLight?: boolean;
  className?: string;
}) {
  const html =
    variant === "stacked"
      ? lockupStackedSvg({ onLight })
      : variant === "horizontal"
        ? lockupHorizontalSvg({ onLight, tagline: true })
        : lockupHeaderSvg({ onLight });
  return (
    <span
      role="img"
      aria-label="Violit"
      className={`inline-flex shrink-0 items-center [&>svg]:h-full [&>svg]:w-auto ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
