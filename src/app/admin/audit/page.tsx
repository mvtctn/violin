"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type AuditRow = { id: string; action: string; target_id: string | null; meta: unknown; at: string; actor_name: string };

export default function AdminAuditPage() {
  const [items, setItems] = useState<AuditRow[]>([]);
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    const d = await adminFetch<{ items: AuditRow[] }>(`/api/admin/audit?action=${encodeURIComponent(filter)}`);
    setItems(d.items);
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Nhật ký kiểm toán (append-only)</h1>
        <div className="flex gap-2">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Lọc action…" className="input w-48 bg-[#0D0912] !py-1.5 text-xs" />
          <a href="/api/admin/audit?csv=1" className="rounded-full border border-[#5FB3A1]/50 bg-[#5FB3A1]/15 px-4 py-1.5 text-xs font-semibold text-[#5FB3A1]">
            Xuất CSV (Owner)
          </a>
        </div>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#2A1B37]">
        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
          <thead className="border-b border-white/10 bg-[#0D0912] text-muted">
            <tr>
              <th className="px-4 py-3">Thời gian</th>
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Hành động</th>
              <th className="px-4 py-3">Đối tượng</th>
              <th className="px-4 py-3">Chi tiết (đã che bí mật)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {items.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5 text-muted tabular-nums">{new Date(r.at).toLocaleString()}</td>
                <td className="px-4 py-2.5 font-semibold text-[#CFA55B]">{r.actor_name}</td>
                <td className="px-4 py-2.5 font-mono">{r.action}</td>
                <td className="px-4 py-2.5 font-mono text-muted">{r.target_id ?? "—"}</td>
                <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[11px] text-muted">{JSON.stringify(r.meta ?? {})}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
