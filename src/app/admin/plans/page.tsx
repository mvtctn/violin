"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type Plan = { id: string; code: string; name_vi: string; price_vnd: number; price_usd_cents: number; interval: string; active: boolean };
type Coupon = { id: string; code: string; percent_off: number | null; amount_off_vnd: number | null; redeemed_count: number; max_redemptions: number | null; active: boolean };
type Hist = { id: string; plan_code: string; old_price_vnd: number; new_price_vnd: number; reason: string; actor_name: string; changed_at: string };

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [history, setHistory] = useState<Hist[]>([]);
  const [pct, setPct] = useState(20);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await adminFetch<{ plans: Plan[]; coupons: Coupon[]; history: Hist[] }>("/api/admin/plans");
    setPlans(d.plans);
    setCoupons(d.coupons);
    setHistory(d.history);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Gói, Giá & Mã giảm giá</h1>
      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        {plans.map((p) => (
          <div key={p.id} className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-2">
            <div className="flex justify-between">
              <span className="font-display text-xl font-bold">{p.name_vi} ({p.code})</span>
              <span className="text-xs text-[#5FB3A1]">{p.active ? "Active" : "Hidden"}</span>
            </div>
            <div className="text-sm text-[#CFA55B] tabular-nums">
              {p.price_vnd.toLocaleString("vi-VN")} ₫ / ${(p.price_usd_cents / 100).toFixed(2)} ({p.interval})
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={async () => {
                  const vnd = Number(prompt("Giá VND mới:", String(p.price_vnd)));
                  const usd = Number(prompt("Giá USD cents mới:", String(p.price_usd_cents)));
                  const reason = prompt("Lý do đổi giá:");
                  const confirm = prompt("Gõ XÁC NHẬN:");
                  if (!Number.isFinite(vnd) || !Number.isFinite(usd) || !reason || !confirm) return;
                  try {
                    await adminFetch("/api/admin/plans", { method: "POST", body: JSON.stringify({ kind: "updatePrice", planId: p.id, priceVnd: vnd, priceUsdCents: usd, reason, confirm }) });
                    setMsg("Đã cập nhật giá & lưu lịch sử.");
                    await load();
                  } catch (e: unknown) {
                    setMsg(e instanceof Error ? e.message : "Error");
                  }
                }}
                className="rounded-full bg-[#CFA55B] px-4 py-1.5 text-xs font-bold text-[#171020]"
              >
                Đổi giá
              </button>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch("/api/admin/plans", { method: "POST", body: JSON.stringify({ kind: "togglePlan", planId: p.id, active: !p.active }) });
                  await load();
                }}
                className="rounded-full border border-white/20 px-4 py-1.5 text-xs"
              >
                {p.active ? "Ẩn gói" : "Hiện gói"}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#EED9A4]">Mã giảm giá</h2>
          <div className="flex gap-2">
            <input type="number" min={1} max={100} value={pct} onChange={(e) => setPct(Number(e.target.value))} className="input w-20 bg-[#171020] !py-1 text-xs" />
            <button
              type="button"
              onClick={async () => {
                const res = await adminFetch<{ code: string }>("/api/admin/plans", { method: "POST", body: JSON.stringify({ kind: "createCoupon", percentOff: pct }) });
                setMsg(`Đã tạo mã: ${res.code}`);
                await load();
              }}
              className="rounded-full bg-[#CFA55B] px-4 py-1 text-xs font-bold text-[#171020]"
            >
              + Tạo mã -{pct}%
            </button>
          </div>
        </div>
        <div className="space-y-1.5 text-xs">
          {coupons.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-xl bg-[#171020] px-3 py-2">
              <span><b className="font-mono text-[#CFA55B]">{c.code}</b> · -{c.percent_off ? `${c.percent_off}%` : `${c.amount_off_vnd}₫`}</span>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch("/api/admin/plans", { method: "POST", body: JSON.stringify({ kind: "toggleCoupon", couponId: c.id, active: !c.active }) });
                  await load();
                }}
                className={c.active ? "text-[#5FB3A1]" : "text-muted"}
              >
                {c.active ? "Active" : "Disabled"}
              </button>
            </div>
          ))}
        </div>
      </div>

      {history.length > 0 && (
        <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-2 text-xs">
          <h2 className="font-semibold text-[#EED9A4]">Lịch sử đổi giá</h2>
          {history.map((h) => (
            <div key={h.id} className="flex justify-between rounded-xl bg-[#171020] px-3 py-2 tabular-nums">
              <span><b>{h.plan_code}</b>: {h.old_price_vnd} → {h.new_price_vnd}₫ ({h.reason})</span>
              <span className="text-muted">{h.actor_name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
