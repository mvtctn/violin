"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type SecretRow = {
  name: string;
  source: "env" | "db" | "none";
  last4: string | null;
  createdAt: string | null;
  rotatedAt: string | null;
  revoked: boolean;
};

export default function AdminSecretsPage() {
  const [masterReady, setMasterReady] = useState(false);
  const [items, setItems] = useState<SecretRow[]>([]);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await adminFetch<{ masterReady: boolean; items: SecretRow[] }>("/api/admin/secrets");
      setMasterReady(d.masterReady);
      setItems(d.items);
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "404");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSecret = async (name: string) => {
    const value = vals[name];
    if (!value) return;
    const confirm = prompt(`Gõ XÁC NHẬN để lưu ${name}:`);
    if (!confirm) return;
    setMsg(null);
    try {
      await adminFetch("/api/admin/secrets", { method: "POST", body: JSON.stringify({ action: "set", name, value, confirm }) });
      setVals((p) => ({ ...p, [name]: "" }));
      setMsg(`Đã lưu ${name} (đã mã hoá AES-256-GCM).`);
      await load();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">API Key Vault (Owner)</h1>
          <p className="mt-1 text-xs text-muted">Mã hoá AES-256-GCM bằng APP_SECRETS_KEY. Giá trị gốc không bao giờ trả về trình duyệt. Khóa lưu ở đây được dùng trước, thiếu thì mới dùng biến môi trường.</p>
          <p className="mt-1 text-xs text-muted">Hai khóa VAPID phải cùng một cặp. Đổi cặp VAPID thì người dùng phải bật lại thông báo đẩy.</p>
        </div>
        <button
          type="button"
          disabled={!masterReady}
          onClick={async () => {
            const confirm = prompt("Gõ XÁC NHẬN để tạo cặp khóa VAPID mới:");
            if (!confirm) return;
            await adminFetch("/api/admin/secrets", { method: "POST", body: JSON.stringify({ action: "generateVapid", confirm }) });
            setMsg("Đã tạo cặp VAPID mới.");
            await load();
          }}
          className="rounded-full bg-[#CFA55B] px-4 py-2 text-xs font-bold text-[#171020] disabled:opacity-40"
        >
          Tạo cặp khóa VAPID mới
        </button>
      </div>

      {!masterReady && (
        <div className="rounded-2xl border border-red-400/40 bg-red-950/30 p-4 text-sm text-red-200">
          Chưa cấu hình khóa chủ <code>APP_SECRETS_KEY</code> (32 byte base64). Tạo bằng <code>openssl rand -base64 32</code> và đặt trên Vigebit để bật lưu bí mật.
        </div>
      )}

      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}

      <div className="space-y-3">
        {items.map((it) => (
          <div key={it.name} className="rounded-2xl border border-white/10 bg-[#2A1B37] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-mono font-bold text-[#EED9A4]">{it.name}</span>
              <span className="rounded-full bg-[#171020] px-3 py-0.5 text-[11px] font-semibold text-[#5FB3A1]">
                Nguồn: {it.source} {it.last4 ? `· ••••${it.last4}` : ""}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="password"
                disabled={!masterReady}
                value={vals[it.name] ?? ""}
                onChange={(e) => setVals((p) => ({ ...p, [it.name]: e.target.value }))}
                placeholder="Nhập key mới…"
                className="input flex-1 bg-[#171020] text-sm"
              />
              <button type="button" disabled={!masterReady} onClick={() => void saveSecret(it.name)} className="rounded-full bg-[#CFA55B] px-4 py-2 text-xs font-bold text-[#171020] disabled:opacity-40">
                Lưu / Xoay khóa
              </button>
              {it.source === "db" && (
                <button
                  type="button"
                  onClick={async () => {
                    const confirm = prompt(`Gõ XÁC NHẬN để thu hồi ${it.name}:`);
                    if (!confirm) return;
                    await adminFetch("/api/admin/secrets", { method: "POST", body: JSON.stringify({ action: "revoke", name: it.name, confirm }) });
                    await load();
                  }}
                  className="rounded-full border border-red-400/40 px-4 py-2 text-xs text-red-300"
                >
                  Thu hồi
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
