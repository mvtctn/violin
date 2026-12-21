import { json } from "@/lib/api";
import { requireAdminApi } from "@/lib/admin-auth";
import { buildCsv } from "@/lib/class-auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const wantCsv = url.searchParams.get("csv") === "1";
  const s = await requireAdminApi(req, wantCsv ? "audit:export" : "audit:read", { write: false });
  if (s instanceof Response) return s;

  const actionFilter = (url.searchParams.get("action") ?? "").trim().toLowerCase();
  const rows = await sql()<{
    id: string;
    action: string;
    target_id: string | null;
    meta: unknown;
    at: string;
    actor_name: string;
  }[]>`
    SELECT a.id, a.action, a.target_id, a.meta, a.at::text,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Admin') AS actor_name
    FROM admin_audit a
    LEFT JOIN profiles p ON p.user_id = a.actor_id
    WHERE (${actionFilter} = '' OR lower(a.action) LIKE ${"%" + actionFilter + "%"})
    ORDER BY a.at DESC LIMIT 200`;

  if (wantCsv) {
    const csv = buildCsv(
      ["Time", "Admin", "Action", "Target", "Meta"],
      rows.map((r) => [r.at, r.actor_name, r.action, r.target_id, JSON.stringify(r.meta ?? {})]),
    );
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="violit-admin-audit.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  }

  return json({ items: rows });
}
