import Link from "next/link";
import type { ReactNode } from "react";

/** Nhóm nội dung: tiêu đề Playfair, các hàng ngăn bằng đường kẻ mảnh, không có khung. */
export function Group({ title, note, action, children }: { title?: string; note?: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <section className="mt-9">
      {title && (
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 flex-1 font-display text-2xl">{title}</h2>
          {action}
        </div>
      )}
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <div className="mt-2 divide-y divide-cream/10">{children}</div>
    </section>
  );
}

type RowProps = { label: ReactNode; sub?: string; value?: ReactNode; tone?: "normal" | "gold" | "muted"; href?: string; onClick?: () => void };

/** Một hàng trong danh sách, cao tối thiểu 56. Không có `value` thì hàng bấm được hiện mũi nhọn. */
export function Row({ label, sub, value, tone = "normal", href, onClick }: RowProps) {
  const color = tone === "gold" ? "text-gold" : tone === "muted" ? "text-muted" : "text-cream";
  const cls = "flex min-h-14 w-full items-center justify-between gap-4 py-2.5 text-left";
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className={`block text-base ${tone === "gold" ? "font-semibold" : tone === "muted" ? "" : "font-medium"} ${color}`}>{label}</span>
        {sub && <span className="block text-sm text-muted">{sub}</span>}
      </span>
      {value !== undefined ? (
        <span className={`shrink-0 text-sm tabular-nums ${tone === "gold" ? "font-semibold text-gold" : "text-muted"}`}>{value}</span>
      ) : href || onClick ? (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 5l7 7-7 7" />
        </svg>
      ) : null}
    </>
  );
  if (href)
    return (
      <Link href={href} className={cls}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {body}
      </button>
    );
  return <div className={cls}>{body}</div>;
}
