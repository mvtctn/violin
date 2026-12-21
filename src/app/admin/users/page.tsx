"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type UserRow = {
  user_id: string;
  email: string;
  display_name: string;
  handle: string | null;
  role: string;
  admin_role: string | null;
  is_minor: boolean;
  guardian_status: string;
  xp: number;
  total_minutes: number;
  suspended_at: string | null;
  plan: string | null;
};

export default function AdminUsersPage() {
  const [items, setItems] = useState<UserRow[]>([]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const d = await adminFetch<{ items: UserRow[] }>(`/api/admin/users?q=${encodeURIComponent(q)}`);
    setItems(d.items);
  }, [q]);

  useEffect(() => {
    void load();
  }, [load]);

  const reveal = async (userId: string) => {
    const d = await adminFetch<{ email: string }>("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({ action: "revealEmail", userId }),
    });
    setRevealed((p) => ({ ...p, [userId]: d.email || "—" }));
  };

  const act = async (body: Record<string, unknown>, okText: string) => {
    setMsg(null);
    try {
      await adminFetch("/api/admin/users", { method: "POST", body: JSON.stringify(body) });
      setMsg(okText);
      await load();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Quản lý người dùng</h1>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tìm tên, handle, user_id, tiền tố email…"
          className="input max-w-xs bg-[#0D0912] text-sm"
        />
      </div>

      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}

      <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#2A1B37]">
        <table className="w-full min-w-[780px] border-collapse text-left text-xs">
          <thead className="border-b border-white/10 bg-[#0D0912] text-muted">
            <tr>
              <th className="px-4 py-3">Người dùng</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Gói / XP</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {items.map((u) => (
              <tr key={u.user_id}>
                <td className="px-4 py-3">
                  <div className="font-semibold text-[#F6EDDF]">{u.display_name || "Violinist"}</div>
                  <div className="font-mono text-[10px] text-muted">{u.user_id.slice(0, 14)}… {u.is_minor ? "· <16" : ""}</div>
                </td>
                <td className="px-4 py-3">
                  <span>{revealed[u.user_id] ?? u.email}</span>
                  {!revealed[u.user_id] && (
                    <button type="button" onClick={() => void reveal(u.user_id)} className="ml-2 text-[#CFA55B] underline">
                      Hiện
                    </button>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded bg-[#171020] px-2 py-0.5 font-semibold text-[#EED9A4]">{u.role}</span>
                  {u.admin_role && <span className="ml-1 rounded bg-[#C55D8A] px-2 py-0.5 font-bold text-white">{u.admin_role}</span>}
                  {u.suspended_at && <span className="ml-1 rounded bg-red-500/80 px-2 py-0.5 font-bold text-white">KHOÁ</span>}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {u.plan ?? "free"} · {u.xp} XP
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => void act({ action: "setRole", userId: u.user_id, role: u.role === "teacher" ? "student" : "teacher" }, "Đã đổi vai trò")}
                    className="text-[#CFA55B] hover:underline"
                  >
                    Đổi role
                  </button>
                  {u.suspended_at ? (
                    <button type="button" onClick={() => void act({ action: "unsuspend", userId: u.user_id }, "Đã mở khoá")} className="text-[#5FB3A1] hover:underline">
                      Mở khoá
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const reason = prompt("Lý do khoá:");
                        const confirm = prompt("Gõ XÁC NHẬN để khoá:");
                        if (reason && confirm) void act({ action: "suspend", userId: u.user_id, reason, confirm }, "Đã khoá tài khoản");
                      }}
                      className="text-red-300 hover:underline"
                    >
                      Khoá
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
