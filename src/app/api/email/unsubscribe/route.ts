import { sql } from "@/lib/db";
import { escapeHtml } from "@/lib/escape-html";
import { verifyUnsubscribe } from "@/lib/unsubscribe";

export const dynamic = "force-dynamic";

function page(body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Violit</title></head>
<body style="margin:0;background:#171020;color:#F6EDDF;font-family:system-ui,sans-serif"><main style="max-width:480px;margin:12vh auto;padding:24px;text-align:center;line-height:1.6">${body}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } },
  );
}

const button = (label: string, on: boolean, qs: string) =>
  `<form method="post" action="?${escapeHtml(qs)}${on ? "&amp;on=1" : ""}"><button style="font:inherit;font-weight:700;border:0;border-radius:999px;padding:12px 22px;background:#CFA55B;color:#171020;cursor:pointer">${label}</button></form>`;

function target(req: Request) {
  const sp = new URL(req.url).searchParams;
  const u = sp.get("u") ?? "";
  const s = sp.get("s") ?? "";
  if (!u || u.length > 200 || !verifyUnsubscribe(u, s)) return null;
  return { u, on: sp.get("on") === "1", qs: new URLSearchParams({ u, s }).toString() };
}

const bad = () => page("<h1>Liên kết không hợp lệ</h1><p>This link is not valid.</p>", 400);

/** Mở liên kết chỉ hiện nút xác nhận: trình quét thư tự mở liên kết nên không được đổi gì ở GET. */
export async function GET(req: Request) {
  const t = target(req);
  if (!t) return bad();
  return page(`<h1>Email thông báo</h1><p>Ngừng nhận email thông báo chung từ Violit? Email về lớp học và tài khoản vẫn được gửi.</p><p>Stop receiving announcement emails from Violit?</p>${button("Ngừng nhận / Unsubscribe", false, t.qs)}`);
}

/** Chữ ký trong liên kết là bằng chứng sở hữu, nên không cần kiểm cùng origin (ứng dụng thư gửi thẳng POST này). */
export async function POST(req: Request) {
  const t = target(req);
  if (!t) return bad();
  await sql()`UPDATE profiles SET email_announcements = ${t.on} WHERE user_id = ${t.u}`;
  return t.on
    ? page("<h1>Đã bật lại</h1><p>Bạn sẽ nhận email thông báo từ Violit. / You are subscribed again.</p>")
    : page(`<h1>Đã ngừng gửi</h1><p>Bạn sẽ không nhận email thông báo chung nữa. / You are unsubscribed.</p>${button("Nhận lại / Resubscribe", true, t.qs)}`);
}
