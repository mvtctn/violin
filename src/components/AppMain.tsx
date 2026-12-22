"use client";
import { usePathname } from "next/navigation";

export function AppMain({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const isEnsemble = path === "/ensemble";
  if (isEnsemble) {
    return (
      <main className="h-[calc(100dvh-57px-56px-env(safe-area-inset-bottom))] max-h-[880px] w-full overflow-hidden px-2.5 pt-2 pb-1 sm:px-4 md:pt-2.5 lg:h-[calc(100dvh-56px)] lg:px-5 lg:py-3">
        {children}
      </main>
    );
  }
  return (
    <main className="mx-auto w-full min-w-0 max-w-7xl px-3.5 pt-5 pb-28 sm:px-6 md:px-8 lg:pt-7 lg:pb-12 xl:px-10">
      {children}
    </main>
  );
}
