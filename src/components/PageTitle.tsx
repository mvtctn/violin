import type { ReactNode } from "react";

/** Tiêu đề lớn đầu trang. Ứng dụng điện thoại có bản riêng: một dòng, trùng tên trên thanh đầu trang. */
export function PageTitle({ children, as: Tag = "h1", className = "font-display text-4xl font-bold" }: { children: ReactNode; as?: "h1" | "h2"; className?: string }) {
  return <Tag className={className}>{children}</Tag>;
}
