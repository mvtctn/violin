"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type Banner = { id: string; text_vi: string; text_en: string; level: string; active: boolean };
type Channel = "push" | "inapp" | "email";
type Bc = { id: string; channel: Channel; title_vi: string; sent_count: number; failed_count: number; target_count: number | null; status: string };

const CHANNELS: Record<Channel, string> = { push: "Thông báo đẩy", inapp: "Trong ứng dụng", email: "Email" };
const STATUS: Record<string, string> = { sending: "Đang gửi", sent: "Đã gửi", failed: "Bị dừng", draft: "Nháp" };
const ERRORS: Record<string, string> = {
  email_not_configured: "Chưa gửi: email chưa được cấu hình hoặc đang tắt (Dịch vụ → Email).",
  push_not_configured: "Chưa gửi: chưa có khóa VAPID (Khóa bí mật).",
  no_recipients: "Chưa gửi: không có ai thuộc nhóm nhận này.",
  confirm_mismatch: "Chưa gửi: chữ xác nhận không đúng.",
  reauth_required: "Chưa gửi: phiên đăng nhập quá 15 phút, hãy đăng nhập lại.",
};

export default function AdminBroadcastsPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [bcs, setBcs] = useState<Bc[]>([]);
  const [bVi, setBVi] = useState("");
  const [bEn, setBEn] = useState("");
  const [tVi, setTVi] = useState("");
  const [tEn, setTEn] = useState("");
  const [bodyVi, setBodyVi] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [channel, setChannel] = useState<Channel>("inapp");
  const [audience, setAudience] = useState<"all" | "student" | "teacher">("all");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await adminFetch<{ banners: Banner[]; broadcasts: Bc[] }>("/api/admin/broadcasts");
    setBanners(d.banners);
    setBcs(d.broadcasts);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sending = bcs.some((b) => b.status === "sending");
  useEffect(() => {
    if (!sending) return;
    const id = setInterval(() => void load().catch(() => undefined), 5000);
    return () => clearInterval(id);
  }, [sending, load]);

  const fail = (e: unknown) => setMsg(ERRORS[e instanceof Error ? e.message : ""] ?? "Có lỗi xảy ra, thông báo chưa được gửi.");

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Banner & Thông báo hàng loạt</h1>
      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#EED9A4]">Banner toàn site</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={bVi} onChange={(e) => setBVi(e.target.value)} placeholder="Nội dung VI" className="input bg-[#171020] text-sm" />
          <input value={bEn} onChange={(e) => setBEn(e.target.value)} placeholder="Content EN" className="input bg-[#171020] text-sm" />
        </div>
        <button
          type="button"
          onClick={async () => {
            await adminFetch("/api/admin/broadcasts", { method: "POST", body: JSON.stringify({ kind: "createBanner", textVi: bVi, textEn: bEn, level: "info" }) });
            setBVi("");
            setBEn("");
            await load();
          }}
          className="rounded-full bg-[#CFA55B] px-5 py-1.5 text-xs font-bold text-[#171020]"
        >
          Tạo banner
        </button>
        <div className="space-y-1.5 text-xs">
          {banners.map((b) => (
            <div key={b.id} className="flex justify-between rounded-xl bg-[#171020] px-3 py-2">
              <span>{b.text_vi}</span>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch("/api/admin/broadcasts", { method: "POST", body: JSON.stringify({ kind: "toggleBanner", id: b.id, active: !b.active }) });
                  await load();
                }}
                className={b.active ? "text-[#5FB3A1]" : "text-muted"}
              >
                {b.active ? "Active" : "Off"}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#EED9A4]">Gửi thông báo hàng loạt</h2>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Kênh gửi" value={channel} onChange={(e) => setChannel(e.target.value as Channel)} className="input !w-auto bg-[#171020] text-sm">
            {Object.entries(CHANNELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select aria-label="Người nhận" value={audience} onChange={(e) => setAudience(e.target.value as typeof audience)} className="input !w-auto bg-[#171020] text-sm">
            <option value="all">Tất cả</option>
            <option value="student">Học viên</option>
            <option value="teacher">Giáo viên</option>
          </select>
        </div>
        <p className="text-xs text-muted">
          {channel === "email"
            ? "Gửi khoảng 100 email mỗi phút. Không gửi cho tài khoản dưới 16 tuổi và người đã từ chối nhận."
            : channel === "push"
              ? "Chỉ tới người đã bật thông báo đẩy trên thiết bị."
              : "Hiện ở đầu trang của người dùng trong 14 ngày, cho tới khi họ đóng."}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={tVi} onChange={(e) => setTVi(e.target.value)} placeholder="Tiêu đề VI" className="input bg-[#171020] text-sm" />
          <input value={tEn} onChange={(e) => setTEn(e.target.value)} placeholder="Title EN" className="input bg-[#171020] text-sm" />
          <input value={bodyVi} onChange={(e) => setBodyVi(e.target.value)} placeholder="Nội dung VI" className="input bg-[#171020] text-sm" />
          <input value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} placeholder="Body EN" className="input bg-[#171020] text-sm" />
        </div>
        <button
          type="button"
          onClick={async () => {
            const confirm = prompt("Gõ XÁC NHẬN để gửi thông báo hàng loạt:");
            if (!confirm) return;
            try {
              const r = await adminFetch<{ targetCount: number; status: string }>("/api/admin/broadcasts", {
                method: "POST",
                body: JSON.stringify({ kind: "sendBroadcast", channel, audienceRole: audience, titleVi: tVi, titleEn: tEn, bodyVi, bodyEn, confirm }),
              });
              setMsg(r.status === "sent" ? `Đã đăng cho ${r.targetCount} người dùng.` : `Bắt đầu gửi tới ${r.targetCount} người dùng. Tiến độ ở danh sách bên dưới.`);
              await load();
            } catch (e) {
              fail(e);
            }
          }}
          className="rounded-full bg-[#C55D8A] px-5 py-2 text-xs font-bold text-white"
        >
          Gửi thông báo
        </button>
        <div className="space-y-1.5 text-xs">
          {bcs.map((x) => (
            <div key={x.id} className="flex justify-between rounded-xl bg-[#171020] px-3 py-2">
              <span>[{CHANNELS[x.channel]}] {x.title_vi}</span>
              <span className="flex items-center gap-2 text-muted tabular-nums">
                {STATUS[x.status] ?? x.status} {x.sent_count}
                {x.channel === "email" && x.target_count ? `/${x.target_count}` : ""}
                {x.failed_count > 0 && ` · ${x.failed_count} lỗi`}
                {x.status === "failed" && (
                  <button
                    type="button"
                    className="font-bold text-[#CFA55B]"
                    onClick={async () => {
                      try {
                        await adminFetch("/api/admin/broadcasts", { method: "POST", body: JSON.stringify({ kind: "resumeBroadcast", id: x.id }) });
                        await load();
                      } catch (e) {
                        fail(e);
                      }
                    }}
                  >
                    Gửi tiếp
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
