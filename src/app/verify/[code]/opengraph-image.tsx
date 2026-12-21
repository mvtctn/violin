import { sql } from "@/lib/db";
import { levelById } from "@/content/curriculum";
import { renderShareOgImage } from "@/lib/og-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function VerifyCertOg({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [row] = await sql()<{ code: string; level_id: string; issued_at: string; holder: string }[]>`
    SELECT
      c.code, c.level_id, to_char(c.issued_at, 'YYYY-MM-DD') AS issued_at,
      CASE WHEN p.show_on_leaderboard THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(p.user_id, 1, 4))
           ELSE 'Violinist #' || substr(p.user_id, 1, 4) END AS holder
    FROM certificates c
    JOIN profiles p ON p.user_id = c.user_id
    WHERE upper(c.code) = ${code.toUpperCase()}`;

  if (!row) {
    return renderShareOgImage({
      badge: "VIOLIT CERTIFICATE",
      title: "Chứng chỉ học Violin trực tuyến",
      subtitle: "Xác minh mã chứng chỉ trên Violit",
    });
  }
  const lvl = levelById(row.level_id);
  return renderShareOgImage({
    badge: "VERIFIED CERTIFICATE",
    stat: row.holder,
    title: lvl ? `Cấp ${lvl.order}: ${lvl.title}` : row.level_id,
    subtitle: `Mã xác minh: ${row.code} · Cấp ngày ${row.issued_at}`,
    footer: `violin.vigebit.app/verify/${row.code}`,
  });
}
