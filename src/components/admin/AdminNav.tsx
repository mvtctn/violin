"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemedViolitLockup } from "@/components/art/ThemedLogo";
import { ThemeToggle } from "@/lib/theme-client";
import type { AdminRole } from "@/lib/admin-auth";

const ITEMS: { href: string; label: string; roles: AdminRole[] }[] = [
  { href: "/admin", label: "Tổng quan", roles: ["owner", "admin", "support", "finance"] },
  { href: "/admin/users", label: "Người dùng", roles: ["owner", "admin", "support"] },
  { href: "/admin/teachers", label: "Giáo viên", roles: ["owner", "admin", "support"] },
  { href: "/admin/reports", label: "Báo cáo & Lớp", roles: ["owner", "admin", "support"] },
  { href: "/admin/broadcasts", label: "Thông báo & Banner", roles: ["owner", "admin"] },
  { href: "/admin/services", label: "Dịch vụ", roles: ["owner", "admin"] },
  { href: "/admin/services/email", label: "Email (Resend)", roles: ["owner", "admin", "support"] },
  { href: "/admin/flags", label: "Tính năng & Giới hạn", roles: ["owner", "admin"] },
  { href: "/admin/secrets", label: "API Key", roles: ["owner"] },
  { href: "/admin/plans", label: "Gói, Giá & Mã giảm", roles: ["owner", "admin", "finance"] },
  { href: "/admin/audit", label: "Nhật ký kiểm toán", roles: ["owner", "admin", "support", "finance"] },
];

export function AdminNav({ role, envLabel }: { role: AdminRole; envLabel: string }) {
  const path = usePathname();
  const allowed = ITEMS.filter((it) => it.roles.includes(role));

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-white/10 bg-ink p-4 lg:w-64 lg:border-r lg:border-b-0">
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link href="/admin" className="flex items-center">
          <ThemedViolitLockup variant="header" className="h-8 w-auto" />
        </Link>
        <div className="flex items-center gap-1.5">
          <ThemeToggle compact />
          <span className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wider ${envLabel === "PRODUCTION" ? "bg-[#C55D8A] text-white" : "bg-[#5FB3A1] text-[#171020]"}`}>
            {envLabel}
          </span>
        </div>
      </div>
      <div className="mb-3 rounded-xl border border-[#CFA55B]/30 bg-[#171020] px-3 py-1.5 text-[11px] font-semibold text-[#EED9A4] uppercase">
        Role: {role}
      </div>
      <nav className="thin-scroll flex gap-1 overflow-x-auto lg:flex-1 lg:flex-col lg:overflow-x-visible">
        {allowed.map((it) => {
          const active =
            it.href === "/admin" || it.href === "/admin/services"
              ? path === it.href
              : path.startsWith(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              className={`shrink-0 rounded-xl px-3 py-2 text-xs font-medium transition ${
                active ? "bg-[#CFA55B] font-bold text-[#171020]" : "text-[#F6EDDF]/80 hover:bg-white/5"
              }`}
            >
              {it.label}
            </Link>
          );
        })}
      </nav>
      <Link href="/dashboard" className="mt-4 hidden text-xs text-muted hover:text-[#CFA55B] lg:block">
        ← Về ứng dụng
      </Link>
    </aside>
  );
}
