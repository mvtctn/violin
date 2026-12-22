/**
 * Tự chạy việc định kỳ mỗi phút: nhắc giờ tập và gửi tiếp thông báo hàng loạt bị ngắt.
 * Không cần dịch vụ cron bên ngoài khi máy chủ luôn chạy. Việc được đánh dấu trong cơ sở dữ liệu
 * nên có thêm cron ngoài hoặc nhiều máy chủ cũng không gửi trùng.
 */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const secret = process.env.CRON_SECRET;
  if (!secret || process.env.INTERNAL_CRON === "off") return;
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const host = process.env.HOSTNAME && !["0.0.0.0", "::"].includes(process.env.HOSTNAME) ? process.env.HOSTNAME : "127.0.0.1";
      const res = await fetch(`http://${host}:${process.env.PORT || 3000}/api/cron/reminders?task=reminders`, {
        headers: { Authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(58_000),
      });
      if (!res.ok) console.warn(`[cron] nhắc tập trả mã ${res.status}`);
    } catch (e) {
      console.warn("[cron] nhắc tập lỗi:", e instanceof Error ? e.message : e);
    } finally {
      running = false;
    }
  }, 60_000);
  timer.unref();
}
