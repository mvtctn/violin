"use client";
import { usePathname } from "next/navigation";

export function AppMain({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const isEnsemble = path === "/ensemble" || path.startsWith("/ensemble/");
  if (isEnsemble) {
    return (
      <main className="h-[calc(100dvh-57px-56px-var(--sat)-env(safe-area-inset-bottom)-var(--notice-h,0px))] w-full overflow-hidden short:h-auto short:overflow-visible short:pb-24 px-2.5 pt-2 pb-1 sm:px-4 md:pt-2.5 xl:h-[calc(100dvh-56px-var(--sat)-var(--notice-h,0px))] xl:px-5 xl:py-3">
        {children}
      </main>
    );
  }
  return (
    <main className="mx-auto w-full min-w-0 max-w-7xl px-3.5 pt-5 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-6 md:px-8 xl:pt-7 xl:pb-12 xl:px-10">
      {children}
    </main>
  );
}
