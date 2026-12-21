import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { logClassAudit } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ classId: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { classId } = await params;
  if (!z.string().uuid().safeParse(classId).success) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [cls] = await db<{ teacher_id: string }[]>`SELECT teacher_id FROM classes WHERE id = ${classId}`;
  if (!cls) return json({ error: "not_found" }, 404);
  if (cls.teacher_id === user.id) return json({ error: "owner_cannot_leave" }, 400);

  const updated = await db<{ user_id: string }[]>`
    UPDATE class_members SET status = 'left'
    WHERE class_id = ${classId} AND user_id = ${user.id} AND status = 'active'
    RETURNING user_id`;
  if (updated.length > 0) {
    await logClassAudit(classId, user.id, "member_left", user.id);
  }
  return json({ ok: true });
}
