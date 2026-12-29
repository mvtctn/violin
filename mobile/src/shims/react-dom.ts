import type { ReactNode } from "react";
/** Lớp `fixed` của ứng dụng tự nổi lên trên, không cần đưa sang chỗ khác trong cây. */
export const createPortal = (n: ReactNode, _to?: unknown) => n;
export const flushSync = (f: () => void) => f();
