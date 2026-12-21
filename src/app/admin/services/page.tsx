"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type Provider = {
  id: string;
  kind: string;
  name: string;
  enabled: boolean;
  is_default: boolean;
  config: Record<string, unknown>;
  secret_ref: string | null;
  health_status: string;
};

export default function AdminServicesPage() {
  const [items, setItems] = useState<Provider[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await adminFetch<{ items: Provider[] }>("/api/admin/services");
    setItems(d.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (p: Provider) => {
    await adminFetch("/api/admin/services", { method: "PATCH", body: JSON.stringify({ id: p.id, enabled: !p.enabled }) });
    setMsg(`Đã cập nhật ${p.name}`);
    await load();
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">Dịch vụ & Nhà cung cấp</h1>
      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((p) => (
          <div key={p.id} className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold tracking-widest text-[#CFA55B] uppercase">{p.kind}</div>
                <div className="font-display text-xl font-bold">{p.name}</div>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${p.enabled ? "bg-[#5FB3A1] text-[#171020]" : "bg-[#171020] text-muted"}`}>
                {p.enabled ? "Bật" : "Tắt"}
              </span>
            </div>
            <div className="text-xs text-muted">
              Secret ref: <span className="font-mono text-[#EED9A4]">{p.secret_ref ?? "—"}</span> · Sức khoẻ: {p.health_status}
            </div>
            {p.kind === "email" ? (
              <Link
                href="/admin/services/email"
                className="inline-block rounded-full bg-[#CFA55B] px-4 py-1.5 text-xs font-bold text-[#171020]"
              >
                Thiết lập Email (Resend) →
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void toggle(p)}
                className="rounded-full border border-white/20 px-4 py-1.5 text-xs font-semibold hover:bg-white/10"
              >
                {p.enabled ? "Tắt dịch vụ" : "Bật dịch vụ"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
