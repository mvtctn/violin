import { useEffect, useState, type ComponentType, type ReactNode } from "react";
/** Nạp thành phần nặng khi cần, giống next/dynamic. */
export default function dynamic<P extends object>(load: () => Promise<ComponentType<P> | { default: ComponentType<P> }>, o?: { loading?: () => ReactNode; ssr?: boolean }) {
  let ready: ComponentType<P> | null = null;
  return function Dynamic(p: P) {
    const [, tick] = useState(0);
    useEffect(() => {
      if (ready) return;
      let on = true;
      void load().then((m) => {
        const x = m as unknown as { default?: ComponentType<P> };
        ready = typeof m === "function" ? m : (x.default ?? (m as unknown as ComponentType<P>));
        if (on) tick((x) => x + 1);
      });
      return () => void (on = false);
    }, []);
    const C = ready;
    return C ? <C {...p} /> : (o?.loading?.() ?? null);
  };
}
