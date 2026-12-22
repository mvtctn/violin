import { sql } from "@/lib/db";
import { isFeatureEnabled } from "@/lib/flags";
import { levelById } from "@/content/curriculum";
import { renderShareOgImage } from "@/lib/og-card";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const type = sp.get("type") ?? "streak";

  if (type === "cert") {
    const code = (sp.get("code") ?? "").trim().toUpperCase();
    if (!code) return new Response("bad_request", { status: 400 });
    const [row] = await sql()<{ code: string; level_id: string; issued_at: string; holder: string }[]>`
      SELECT
        c.code,
        c.level_id,
        to_char(c.issued_at, 'YYYY-MM-DD') AS issued_at,
        CASE WHEN p.show_on_leaderboard THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(p.user_id, 1, 4))
             ELSE 'Violinist #' || substr(p.user_id, 1, 4) END AS holder
      FROM certificates c
      JOIN profiles p ON p.user_id = c.user_id
      WHERE upper(c.code) = ${code}`;
    if (!row) return new Response("not_found", { status: 404 });
    const lvl = levelById(row.level_id);
    return renderShareOgImage({
      badge: "VERIFIED CERTIFICATE",
      stat: row.holder,
      title: lvl ? `Cấp ${lvl.order}: ${lvl.title}` : row.level_id,
      subtitle: `Mã xác minh: ${row.code} · Cấp ngày ${row.issued_at}`,
      footer: `Xác minh trực tuyến tại violin.vigebit.app/verify/${row.code}`,
    });
  }

  if (type === "recital") {
    const code = (sp.get("code") ?? "").trim().toUpperCase();
    if (!code) return new Response("bad_request", { status: 400 });
    if (!(await isFeatureEnabled("virtual_recitals"))) return new Response("not_found", { status: 404 });
    const [row] = await sql()<{ title: string; share_code: string; holder: string; created_at: string }[]>`
      SELECT
        rc.title, rc.share_code,
        to_char(rc.created_at, 'YYYY-MM-DD') AS created_at,
        CASE WHEN p.show_on_leaderboard THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(rc.user_id, 1, 4))
             ELSE 'Violinist #' || substr(rc.user_id, 1, 4) END AS holder
      FROM recitals rc
      JOIN profiles p ON p.user_id = rc.user_id
      WHERE upper(rc.share_code) = ${code} AND rc.is_public = true`;
    if (!row) return new Response("not_found", { status: 404 });
    return renderShareOgImage({
      badge: "VIRTUAL RECITAL",
      title: row.title.slice(0, 70),
      subtitle: `Biểu diễn bởi ${row.holder} · ${row.created_at}`,
      footer: `Nghe bản thu tại violin.vigebit.app/recital/${row.share_code}`,
    });
  }

  // Default: streak card (safe clamped query params)
  const days = Math.max(0, Math.min(3650, Number(sp.get("days") ?? 0) || 0));
  const minutes = Math.max(0, Math.min(100000, Number(sp.get("minutes") ?? 0) || 0));
  const rawName = (sp.get("name") ?? "Violinist").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 40) || "Violinist";

  return renderShareOgImage({
    badge: "PRACTICE STREAK",
    stat: `${days} ngày liên tiếp`,
    title: `${rawName} đang giữ nhịp tập violin`,
    subtitle: `Tổng thời gian luyện tập: ${minutes} phút cùng Violit`,
  });
}
