import type { ComponentType } from "react";
/** Thẻ HTML/SVG → thành phần native. hosts.tsx điền vào; tách riêng để JSX runtime không phụ thuộc vòng. */
export const hosts: Record<string, ComponentType<Record<string, unknown>> & { tag?: string }> = {};
