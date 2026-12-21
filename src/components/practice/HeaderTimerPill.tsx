"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatMmSs, usePracticeTimer } from "./PracticeTimerContext";
import { Icon } from "@/components/art/Icons";

/** Widget đồng hồ nhỏ hiện trên header/sidebar mọi trang khi buổi tập đang chạy. */
export function HeaderTimerPill() {
  const path = usePathname();
  const { secs, running } = usePracticeTimer();
  if (path === "/practice" || (!running && secs === 0)) return null;

  return (
    <Link
      href="/practice"
      aria-label="Practice session timer"
      className="inline-flex items-center gap-1.5 rounded-full border border-[#CFA55B]/50 bg-[#171020] px-2.5 py-1 font-mono text-xs font-bold text-[#CFA55B] tabular-nums transition hover:border-[#CFA55B]"
    >
      <Icon name="clock" className="h-3.5 w-3.5 shrink-0" />
      <span>{formatMmSs(secs)}</span>
      {running && <span className="h-1.5 w-1.5 rounded-full bg-[#5FB3A1]" />}
    </Link>
  );
}
