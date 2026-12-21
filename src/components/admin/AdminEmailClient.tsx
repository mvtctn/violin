"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type DnsRecord = {
  record?: string;
  type: string;
  name: string;
  value: string;
  ttl?: string;
  status?: string;
  priority?: number;
};

type StatsBucket = { sent: number; delivered: number; bounced: number; complained: number; failed: number; suppressed: number };

type EmailState = {
  canEdit: boolean;
  masterKeyState: "ok" | "missing" | "invalid";
  enabled: boolean;
  healthStatus: string;
  key: {
    present: boolean;
    status: "ok" | "missing" | "master_key_missing" | "decrypt_failed";
    masked: string | null;
    last4: string | null;
    scope: "full" | "send_only" | "unknown";
    createdAt: string | null;
    rotatedAt: string | null;
  };
  webhook: {
    url: string;
    secretPresent: boolean;
    secretStatus: string;
    secretMasked: string | null;
    lastEventAt: string | null;
    events24h: number;
  };
  config: {
    domain: string;
    domainId: string | null;
    domainStatus: "not_started" | "pending" | "verified" | "failed" | "unknown";
    domainRecords: DnsRecord[];
    domainManualVerified: boolean;
    keyScope: "full" | "send_only" | "unknown";
    fromName: string;
    fromLocal: string;
    replyTo: string;
    lastTestOkAt: string | null;
    lastTestProviderId: string | null;
    lastError: string | null;
  };
  steps: { step1: boolean; step2: boolean; step3: boolean; step4: boolean };
  stats: { d7: StatsBucket; d30: StatsBucket };
  suppressionsCount: number;
  recentLogs: {
    id: string;
    recipient_hint: string;
    template: string;
    subject: string;
    status: string;
    provider_id: string | null;
    error_code: string | null;
    error_detail: string | null;
    created_at: string;
  }[];
  suppressions: { email_hash: string; email_hint: string; reason: string; created_at: string }[];
  ownerEmailHint: string | null;
};

const PS_KEY_CMD = `$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)`;

export function AdminEmailClient() {
  const [data, setData] = useState<EmailState | null>(null);
  const [tab, setTab] = useState<"wizard" | "logs" | "suppressions">("wizard");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [domainInput, setDomainInput] = useState("");
  const [addDomainConfirm, setAddDomainConfirm] = useState("");
  const [fromName, setFromName] = useState("Violit");
  const [fromLocal, setFromLocal] = useState("no-reply");
  const [replyTo, setReplyTo] = useState("");
  const [whSecret, setWhSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await adminFetch<EmailState>("/api/admin/services/email");
      setData(d);
      setDomainInput((prev) => prev || d.config.domain);
      setFromName(d.config.fromName || "Violit");
      setFromLocal(d.config.fromLocal || "no-reply");
      setReplyTo(d.config.replyTo || "");
    } catch {
      setErr("Không tải được cấu hình email.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (body: Record<string, unknown>, okText: string) => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await adminFetch<Record<string, unknown>>("/api/admin/services/email", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setMsg(okText);
      await load();
      return res;
    } catch (e) {
      const raw = e instanceof Error ? e.message : "";
      if (raw.includes("reauth_required")) {
        setErr("Phiên đăng nhập đã quá 15 phút. Vui lòng đăng nhập lại để thao tác.");
      } else if (raw.includes("invalid_key_format")) {
        setErr("API key phải bắt đầu bằng re_ và đủ độ dài.");
      } else if (raw.includes("invalid_api_key")) {
        setErr("Resend từ chối API key này. Không lưu.");
      } else if (raw.includes("confirm_mismatch")) {
        setErr("Chuỗi xác nhận chưa khớp.");
      } else if (raw.includes("master_key_missing")) {
        setErr("Chưa cấu hình khóa chủ APP_SECRETS_KEY.");
      } else if (raw.includes("steps_incomplete")) {
        setErr("Cần hoàn thành cả 4 bước (gồm gửi thử thành công) trước khi bật gửi email.");
      } else if (raw.includes("invalid_webhook_secret")) {
        setErr("Signing secret phải bắt đầu bằng whsec_...");
      } else {
        setErr(`Thao tác thất bại: ${raw || "kiểm tra lại thông tin."}`);
      }
      return null;
    } finally {
      setBusy(false);
    }
  };

  const copy = async (text: string, label = "Đã sao chép!") => {
    try {
      await navigator.clipboard.writeText(text);
      setMsg(label);
    } catch {
      /* ignore */
    }
  };

  if (!data) {
    return <div className="p-8 text-sm text-muted">Đang tải cấu hình Email (Resend)...</div>;
  }

  const canEdit = data.canEdit;
  const masterOk = data.masterKeyState === "ok";
  const keyDecryptFailed = data.key.status === "decrypt_failed";
  const stepBadge = (ok: boolean) => (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ok ? "bg-[#5FB3A1] text-[#171020]" : "bg-[#171020] text-[#EED9A4]"}`}>
      {ok ? "✓" : "✗"}
    </span>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F6EDDF]">Email (Resend)</h1>
          <p className="mt-1 text-sm text-muted">
            Nguồn cấu hình duy nhất: mã hoá AES-256-GCM trong bảng <code className="text-[#EED9A4]">secrets</code> (không đọc biến môi trường Resend/MAIL_*).
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${data.enabled ? "bg-[#5FB3A1] text-[#171020]" : "bg-[#2A1B37] text-[#EED9A4]"}`}>
          {data.enabled ? "Đang bật" : "Đang tắt"}
        </span>
      </div>

      {!canEdit && (
        <div className="rounded-2xl border border-[#CFA55B]/40 bg-[#2A1B37] p-3 text-xs text-[#EED9A4]">
          Chế độ chỉ xem: chỉ vai trò <b>owner</b> mới được lưu key, đổi domain, gửi thử hoặc bật gửi email.
        </div>
      )}

      {/* Master key warning */}
      {!masterOk && (
        <div className="space-y-3 rounded-3xl border border-[#C55D8A] bg-[#2A1B37] p-5">
          <div className="font-display text-lg font-bold text-[#F6EDDF]">
            Chưa có khóa chủ để mã hoá key ({data.masterKeyState === "invalid" ? "APP_SECRETS_KEY sai độ dài" : "thiếu APP_SECRETS_KEY"})
          </div>
          <p className="text-xs text-[#F6EDDF]/80">
            Biến môi trường <code>APP_SECRETS_KEY</code> phải giải mã base64 ra đúng 32 byte. Form nạp key đang tạm khoá; hệ thống email tự tắt êm (không lỗi 500).
          </p>
          <div className="space-y-2 rounded-2xl bg-[#171020] p-3 font-mono text-[11px] text-[#EED9A4]">
            <div className="break-all">{PS_KEY_CMD}</div>
            <div className="text-muted"># Sau đó đặt trên Vigebit Dashboard hoặc CLI:</div>
            <div>vgit env set APP_SECRETS_KEY &lt;chuỗi_44_ký_tự&gt;</div>
          </div>
          <button type="button" onClick={() => void copy(PS_KEY_CMD, "Đã chép lệnh PowerShell!")} className="rounded-full bg-[#CFA55B] px-4 py-1.5 text-xs font-bold text-[#171020]">
            Sao chép lệnh tạo khóa
          </button>
        </div>
      )}

      {keyDecryptFailed && (
        <div className="rounded-2xl border border-[#C55D8A] bg-[#2A1B37] p-4 text-sm text-[#F6EDDF]">
          <b>Key đã lưu không giải mã được (khóa chủ đã thay đổi). Hãy nạp lại key.</b>
        </div>
      )}

      {data.config.lastError && (
        <div className="rounded-2xl border border-red-400/40 bg-red-950/30 p-3 text-xs text-red-200">
          Lỗi gần nhất: {data.config.lastError}
        </div>
      )}

      {msg && (
        <div className="fixed right-4 bottom-4 z-50 flex max-w-md items-center gap-3 rounded-2xl border border-[#5FB3A1]/60 bg-[#171020]/95 px-4 py-3 text-sm text-[#5FB3A1] shadow-2xl backdrop-blur">
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg(null)} className="text-xs text-muted hover:text-cream" aria-label="Đóng">✕</button>
        </div>
      )}
      {err && (
        <div role="alert" className="fixed right-4 bottom-4 z-50 flex max-w-md items-center gap-3 rounded-2xl border border-red-400/60 bg-red-950/95 px-4 py-3 text-sm text-red-100 shadow-2xl backdrop-blur">
          <span>{err}</span>
          <button type="button" onClick={() => setErr(null)} className="text-xs text-red-200 hover:text-white" aria-label="Đóng">✕</button>
        </div>
      )}

      {/* Stats 7d / 30d */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Đã gửi (7d / 30d)", `${data.stats.d7.sent} / ${data.stats.d30.sent}`, "#CFA55B"],
          ["Đã giao (7d / 30d)", `${data.stats.d7.delivered} / ${data.stats.d30.delivered}`, "#5FB3A1"],
          ["Trả lại (7d / 30d)", `${data.stats.d7.bounced} / ${data.stats.d30.bounced}`, "#C55D8A"],
          ["Spam (7d / 30d)", `${data.stats.d7.complained} / ${data.stats.d30.complained}`, "#EED9A4"],
        ].map(([lbl, val, col]) => (
          <div key={lbl} className="rounded-2xl border border-white/10 bg-[#2A1B37] p-4">
            <div className="font-display text-xl font-bold tabular-nums" style={{ color: col }}>{val}</div>
            <div className="text-[11px] text-muted">{lbl}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          ["wizard", "Thiết lập 4 bước"],
          ["logs", `Nhật ký gửi (${data.recentLogs.length})`],
          ["suppressions", `Danh sách chặn (${data.suppressionsCount})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k as typeof tab)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold ${tab === k ? "bg-[#CFA55B] text-[#171020]" : "bg-[#2A1B37] text-muted"}`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === "wizard" && (
        <div className="space-y-5">
          {/* Step 1: API Key */}
          <section className="space-y-3 rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">1. Nạp API Key Resend</h2>
              {stepBadge(data.steps.step1)}
            </div>
            {data.key.present && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#171020] px-4 py-3 text-xs">
                <span className="font-mono text-[#EED9A4]">{data.key.masked}</span>
                <span className="text-muted">
                  Quyền:{" "}
                  <b className="text-[#F6EDDF]">
                    {data.key.scope === "full" ? "Đầy đủ (tự kiểm tra domain)" : data.key.scope === "send_only" ? "Chỉ gửi (kiểm tra domain thủ công)" : "—"}
                  </b>
                </span>
              </div>
            )}
            {canEdit && (
              <div className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    disabled={!masterOk || busy}
                    placeholder="re_..."
                    className="input bg-[#171020] text-sm"
                  />
                  <button
                    type="button"
                    disabled={!masterOk || busy || !apiKeyInput.trim()}
                    onClick={async () => {
                      const res = await act({ action: "saveKey", apiKey: apiKeyInput.trim() }, "Đã kiểm tra & lưu API key Resend!");
                      if (res) setApiKeyInput("");
                    }}
                    className="shrink-0 rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020] disabled:opacity-40"
                  >
                    {data.key.present ? "Thay key" : "Lưu và kiểm tra"}
                  </button>
                </div>
                {data.key.present && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                    <input
                      value={deleteConfirm}
                      onChange={(e) => setDeleteConfirm(e.target.value)}
                      placeholder='Gõ "RESEND" để xoá key'
                      className="input w-52 bg-[#171020] text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy || deleteConfirm.trim().toUpperCase() !== "RESEND"}
                      onClick={async () => {
                        const res = await act({ action: "deleteKey", confirm: deleteConfirm }, "Đã xoá key Resend và tắt gửi email.");
                        if (res) setDeleteConfirm("");
                      }}
                      className="rounded-full border border-red-400/40 px-4 py-1.5 text-xs text-red-300 disabled:opacity-35"
                    >
                      Xoá key
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Step 2: Domain */}
          <section className="space-y-3 rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">2. Domain gửi thư</h2>
              {stepBadge(data.steps.step2)}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                disabled={!canEdit || busy}
                placeholder="mail.violit.app"
                className="input bg-[#171020] text-sm"
              />
              {canEdit && (
                <button
                  type="button"
                  disabled={busy || !domainInput.trim()}
                  onClick={() => void act({ action: "saveDomain", domain: domainInput.trim() }, "Đã lưu domain gửi thư.")}
                  className="shrink-0 rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020] disabled:opacity-40"
                >
                  Lưu domain
                </button>
              )}
            </div>
            <div className="text-xs text-muted">
              Trạng thái: <b className="text-[#EED9A4]">{data.config.domainStatus}</b>
              {data.config.domainManualVerified && <span className="ml-2 text-[#5FB3A1]">(Đã xác minh thủ công)</span>}
            </div>

            {canEdit && data.steps.step1 && data.config.domain && data.config.keyScope !== "send_only" && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => void act({ action: "checkDomain" }, "Đã kiểm tra trạng thái domain trên Resend.")} className="rounded-full border border-[#CFA55B]/50 px-4 py-1.5 text-xs font-semibold text-[#EED9A4]">
                    Kiểm tra domain
                  </button>
                  {data.config.domainId && data.config.domainStatus !== "verified" && (
                    <button type="button" disabled={busy} onClick={() => void act({ action: "verifyDomain" }, "Đã yêu cầu Resend kiểm tra lại DNS.")} className="rounded-full bg-[#5FB3A1] px-4 py-1.5 text-xs font-bold text-[#171020]">
                      Yêu cầu Resend kiểm tra lại
                    </button>
                  )}
                </div>
                {!data.config.domainId && (
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#171020] p-3">
                    <input
                      value={addDomainConfirm}
                      onChange={(e) => setAddDomainConfirm(e.target.value)}
                      placeholder={`Gõ "${data.config.domain}" để thêm vào Resend`}
                      className="input flex-1 bg-[#2A1B37] text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy || addDomainConfirm.trim().toLowerCase() !== data.config.domain.toLowerCase()}
                      onClick={async () => {
                        const res = await act({ action: "addDomain", confirm: addDomainConfirm }, "Đã thêm domain vào Resend!");
                        if (res) setAddDomainConfirm("");
                      }}
                      className="rounded-full bg-[#CFA55B] px-4 py-1.5 text-xs font-bold text-[#171020] disabled:opacity-40"
                    >
                      Thêm domain vào Resend
                    </button>
                  </div>
                )}
                {data.config.domainRecords.length > 0 && (
                  <div className="overflow-x-auto rounded-2xl bg-[#171020] p-3">
                    <table className="w-full text-left text-[11px]">
                      <thead className="text-muted">
                        <tr>
                          <th className="pb-2 pr-3">Loại</th>
                          <th className="pb-2 pr-3">Tên (Name)</th>
                          <th className="pb-2 pr-3">Giá trị (Value)</th>
                          <th className="pb-2 pr-3">TTL</th>
                          <th className="pb-2">Sao chép</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {data.config.domainRecords.map((r, i) => (
                          <tr key={`${r.type}-${r.name}-${i}`}>
                            <td className="py-2 pr-3 font-mono text-[#CFA55B]">{r.type}</td>
                            <td className="py-2 pr-3 font-mono break-all">{r.name}</td>
                            <td className="py-2 pr-3 font-mono break-all max-w-[260px]">{r.value}</td>
                            <td className="py-2 pr-3 text-muted">{r.ttl ?? "Auto"}</td>
                            <td className="py-2">
                              <button type="button" onClick={() => void copy(r.value, "Đã chép giá trị DNS!")} className="text-[#5FB3A1] underline">
                                Chép
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {canEdit && data.steps.step1 && data.config.domain && data.config.keyScope !== "full" && (
              <div className="space-y-2 rounded-2xl bg-[#171020] p-4 text-xs">
                <p className="text-[#EED9A4]">
                  Key chỉ có quyền gửi — hãy thêm domain <b>{data.config.domain}</b> và bản ghi DNS trực tiếp trong trang quản trị Resend, sau đó đánh dấu thủ công:
                </p>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={data.config.domainManualVerified}
                    onChange={(e) => void act({ action: "setManualVerified", verified: e.target.checked }, "Đã cập nhật xác minh thủ công.")}
                  />
                  <span>Đã xác minh trên Resend</span>
                </label>
              </div>
            )}
          </section>

          {/* Step 3: Sender */}
          <section className="space-y-3 rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">3. Người gửi</h2>
              {stepBadge(data.steps.step3)}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1 text-xs text-muted">
                <span>Tên người gửi</span>
                <input value={fromName} onChange={(e) => setFromName(e.target.value)} disabled={!canEdit || busy} className="input bg-[#171020] text-sm" />
              </label>
              <label className="block space-y-1 text-xs text-muted">
                <span>Địa chỉ trước @</span>
                <input value={fromLocal} onChange={(e) => setFromLocal(e.target.value)} disabled={!canEdit || busy} placeholder="no-reply" className="input bg-[#171020] text-sm" />
              </label>
              <label className="block space-y-1 text-xs text-muted">
                <span>Reply-to (tuỳ chọn)</span>
                <input value={replyTo} onChange={(e) => setReplyTo(e.target.value)} disabled={!canEdit || busy} placeholder="support@..." className="input bg-[#171020] text-sm" />
              </label>
            </div>
            <div className="rounded-2xl bg-[#171020] px-4 py-2 font-mono text-xs text-[#EED9A4]">
              From: {fromName || "Violit"} &lt;{fromLocal || "no-reply"}@{data.config.domain || "example.com"}&gt;
            </div>
            {canEdit && (
              <button
                type="button"
                disabled={busy || !data.config.domain}
                onClick={() => void act({ action: "saveSender", fromName, fromLocal, replyTo }, "Đã lưu thông tin người gửi.")}
                className="rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020] disabled:opacity-40"
              >
                Lưu người gửi
              </button>
            )}
          </section>

          {/* Step 4: Test & Enable */}
          <section className="space-y-3 rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">4. Gửi thử và bật</h2>
              {stepBadge(data.steps.step4)}
            </div>
            <p className="text-xs text-muted">
              Email thử CHỈ gửi tới chính email tài khoản owner đang đăng nhập ({data.ownerEmailHint ?? "—"}).
            </p>
            {data.config.lastTestOkAt && (
              <div className="rounded-2xl bg-[#171020] px-4 py-2 text-xs text-[#5FB3A1] tabular-nums">
                ✓ Gửi thử thành công lúc {new Date(data.config.lastTestOkAt).toLocaleString()} · provider_id: <code className="text-[#EED9A4]">{data.config.lastTestProviderId ?? "—"}</code>
              </div>
            )}
            {canEdit && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={busy || !data.steps.step1 || !data.steps.step2 || !data.steps.step3}
                  onClick={() => void act({ action: "sendTest" }, "Đã gửi email thử tới email của bạn!")}
                  className="rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020] disabled:opacity-40"
                >
                  Gửi email thử
                </button>
                <button
                  type="button"
                  disabled={busy || (!data.enabled && !data.steps.step4)}
                  onClick={() => void act({ action: "toggleEnabled", enabled: !data.enabled }, data.enabled ? "Đã tắt gửi email ngay lập tức." : "Đã bật gửi email!")}
                  className={`rounded-full px-5 py-2 text-xs font-bold disabled:opacity-40 ${data.enabled ? "border border-red-400/50 text-red-200" : "bg-[#5FB3A1] text-[#171020]"}`}
                >
                  {data.enabled ? "Tắt gửi email" : "Bật gửi email"}
                </button>
              </div>
            )}
          </section>

          {/* Webhook (optional) */}
          <section className="space-y-3 rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
            <h2 className="font-display text-xl font-bold">Webhook Resend (tuỳ chọn)</h2>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#171020] px-4 py-2 text-xs">
              <code className="break-all text-[#EED9A4]">{data.webhook.url}</code>
              <button type="button" onClick={() => void copy(data.webhook.url, "Đã chép URL webhook!")} className="text-[#5FB3A1] underline">
                Sao chép
              </button>
            </div>
            <div className="text-xs text-muted">
              Chọn 4 sự kiện trên Resend: <code>email.sent</code>, <code>email.delivered</code>, <code>email.bounced</code>, <code>email.complained</code>.
            </div>
            <div className="text-xs text-muted tabular-nums">
              Lần nhận gần nhất: {data.webhook.lastEventAt ? new Date(data.webhook.lastEventAt).toLocaleString() : "Chưa có"} · 24h qua: <b>{data.webhook.events24h}</b> sự kiện
            </div>
            {data.webhook.secretPresent && (
              <div className="font-mono text-xs text-[#EED9A4]">Signing secret: {data.webhook.secretMasked}</div>
            )}
            {canEdit && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="password"
                  value={whSecret}
                  onChange={(e) => setWhSecret(e.target.value)}
                  disabled={!masterOk || busy}
                  placeholder="whsec_..."
                  className="input bg-[#171020] text-sm"
                />
                <button
                  type="button"
                  disabled={!masterOk || busy || !whSecret.trim()}
                  onClick={async () => {
                    const res = await act({ action: "saveWebhookSecret", secret: whSecret.trim() }, "Đã lưu Signing secret webhook.");
                    if (res) setWhSecret("");
                  }}
                  className="shrink-0 rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020] disabled:opacity-40"
                >
                  Lưu secret
                </button>
                {data.webhook.secretPresent && (
                  <button type="button" disabled={busy} onClick={() => void act({ action: "deleteWebhookSecret" }, "Đã xoá webhook secret.")} className="shrink-0 rounded-full border border-red-400/40 px-4 py-2 text-xs text-red-300">
                    Xoá
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "logs" && (
        <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#2A1B37] p-4">
          {data.recentLogs.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted">Chưa có nhật ký gửi email nào.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="text-muted">
                <tr>
                  <th className="pb-2 pr-3">Thời gian</th>
                  <th className="pb-2 pr-3">Người nhận</th>
                  <th className="pb-2 pr-3">Mẫu</th>
                  <th className="pb-2 pr-3">Trạng thái</th>
                  <th className="pb-2">Lỗi / ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.recentLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-3 text-muted tabular-nums whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</td>
                    <td className="py-2 pr-3 font-mono">{l.recipient_hint}</td>
                    <td className="py-2 pr-3">{l.template}</td>
                    <td className="py-2 pr-3 font-semibold text-[#EED9A4]">{l.status}</td>
                    <td className="py-2 font-mono text-[11px] text-muted">{l.error_code ?? l.provider_id ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "suppressions" && (
        <div className="space-y-2 rounded-3xl border border-white/10 bg-[#2A1B37] p-4">
          {data.suppressions.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted">Danh sách chặn đang trống.</div>
          ) : (
            data.suppressions.map((s) => (
              <div key={s.email_hash} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#171020] px-4 py-2 text-xs">
                <div>
                  <span className="font-mono text-[#EED9A4]">{s.email_hint}</span>
                  <span className="ml-2 text-muted">· {s.reason} · {new Date(s.created_at).toLocaleDateString()}</span>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void act({ action: "removeSuppression", emailHash: s.email_hash }, "Đã gỡ khỏi danh sách chặn.")}
                    className="text-red-300 underline"
                  >
                    Gỡ
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
