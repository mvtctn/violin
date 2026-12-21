import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { buildCsv, getClassAccess } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

/** Xuất sổ điểm CSV (UTF-8 có BOM cho Excel đọc đúng tiếng Việt, KHÔNG bao giờ có email). */
export async function GET(req: Request, { params }: { params: Promise<{ classId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { classId } = await params;
  if (!z.string().uuid().safeParse(classId).success) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [profRole] = await db<{ role: string }[]>`SELECT role FROM profiles WHERE user_id = ${user.id}`;
  if (profRole?.role !== "teacher") return json({ error: "forbidden" }, 403);

  const access = await getClassAccess(classId, user.id);
  if (!access || !access.isStaff) return json({ error: "forbidden" }, 403);
  const [cls] = await db<{ name: string }[]>`SELECT name FROM classes WHERE id = ${classId}`;
  const students = await db<{ user_id: string; name: string }[]>`
    SELECT
      cm.user_id,
      COALESCE(NULLIF(trim(cm.nickname), ''), NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(cm.user_id, 1, 4)) AS name
    FROM class_members cm
    JOIN profiles p ON p.user_id = cm.user_id
    WHERE cm.class_id = ${classId} AND cm.role = 'student' AND cm.status = 'active'
    ORDER BY name ASC`;

  const assignments = await db<{ id: string; title: string }[]>`
    SELECT id, title FROM assignments WHERE class_id = ${classId} ORDER BY created_at ASC`;

  const subs = await db<{ assignment_id: string; user_id: string; grade: number | null }[]>`
    SELECT s.assignment_id, s.user_id, s.grade
    FROM submissions s
    JOIN assignments a ON a.id = s.assignment_id
    WHERE a.class_id = ${classId}`;

  const subMap = new Map<string, number | null>();
  for (const s of subs) subMap.set(`${s.user_id}:${s.assignment_id}`, s.grade);

  const headers = ["Student", ...assignments.map((a) => a.title)];
  const rows = students.map((st) => [
    st.name,
    ...assignments.map((a) => {
      const key = `${st.user_id}:${a.id}`;
      if (!subMap.has(key)) return "Chưa nộp";
      const g = subMap.get(key);
      return g === null || g === undefined ? "Chờ chấm" : g;
    }),
  ]);

  const csv = buildCsv(headers, rows);
  const safeName = (cls?.name ?? "class").replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 40) || "class";
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="gradebook-${safeName}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
