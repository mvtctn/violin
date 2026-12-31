import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { CLASSES_OPEN } from "@/lib/classes-open";
import { sql } from "@/lib/db";
import { deleteUserAccountTx, LastOwnerError } from "@/lib/delete-account";
import { sessionCookieName, sessionCookieOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

const delSchema = z.object({
  confirm: z.string().trim(),
});

/** Xoá tài khoản cá nhân trong một transaction. Yêu cầu gõ "XOÁ" hoặc "DELETE". */
export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = delSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const c = parsed.data.confirm.toUpperCase();
  if (c !== "XOÁ" && c !== "XOA" && c !== "DELETE") {
    return json({ error: "confirm_mismatch" }, 400);
  }

  const db = sql();
  const [activeClasses] = await db<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt
    FROM classes c
    JOIN class_members cm ON cm.class_id = c.id AND cm.role = 'student' AND cm.status = 'active'
    WHERE c.teacher_id = ${user.id} AND c.archived_at IS NULL`;
  // Khi phần lớp học đang ẩn thì giáo viên không đóng lớp được: cho xóa luôn, lớp được lưu trữ và giữ cho học viên
  if (CLASSES_OPEN && (activeClasses?.cnt ?? 0) > 0) {
    return json({ error: "teacher_has_active_students" }, 409);
  }

  try {
    await deleteUserAccountTx(user.id);
  } catch (e) {
    if (e instanceof LastOwnerError) return json({ error: "cannot_delete_last_owner" }, 409);
    throw e;
  }
  const res = json({ ok: true });
  res.cookies.set(sessionCookieName(), "", { ...sessionCookieOptions(0), maxAge: 0 });
  return res;
}
