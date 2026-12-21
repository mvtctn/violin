import { sql } from "@/lib/db";
import { renderShareOgImage } from "@/lib/og-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function RecitalOg({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [row] = await sql()<{ title: string; share_code: string; holder: string; created_at: string }[]>`
    SELECT
      rc.title, rc.share_code, to_char(rc.created_at, 'YYYY-MM-DD') AS created_at,
      CASE WHEN p.show_on_leaderboard THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(rc.user_id, 1, 4))
           ELSE 'Violinist #' || substr(rc.user_id, 1, 4) END AS holder
    FROM recitals rc
    JOIN profiles p ON p.user_id = rc.user_id
    WHERE upper(rc.share_code) = ${code.toUpperCase()} AND rc.is_public = true`;

  if (!row) {
    return renderShareOgImage({
      badge: "VIRTUAL RECITAL",
      title: "Buổi biểu diễn Violin ảo",
      subtitle: "Nghe bản thu biểu diễn trên Violit",
    });
  }
  return renderShareOgImage({
    badge: "VIRTUAL RECITAL",
    title: row.title.slice(0, 70),
    subtitle: `Biểu diễn bởi ${row.holder} · ${row.created_at}`,
    footer: `violin.vigebit.app/recital/${row.share_code}`,
  });
}
