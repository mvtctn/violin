import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { checkRateLimit, getClassCaps, logClassAudit, recordRateLimit, requireApprovedTeacher } from "@/lib/class-auth";
import { cleanText, COVER_COLORS, makeInviteCode } from "@/lib/invite";

export const dynamic = "force-dynamic";

const createClassSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().max(400).optional(),
  levelId: z.string().max(16).optional(),
  coverColor: z.string().max(16).optional(),
  maxStudents: z.number().int().min(1).max(200).optional(),
  joinMode: z.enum(["open", "approval", "closed"]).optional(),
});

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const okTeacher = await requireApprovedTeacher(user.id);
  if (okTeacher instanceof Response) return okTeacher;
  const db = sql();

  const { maxClasses, maxStudents } = await getClassCaps(user.id);

  const [cntRow] = await db<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt FROM classes WHERE teacher_id = ${user.id} AND archived_at IS NULL`;
  if ((cntRow?.cnt ?? 0) >= maxClasses) return json({ error: "max_classes_reached", limit: maxClasses }, 409);

  const okRate = await checkRateLimit(user.id, "create_class", 5, 1440);
  if (!okRate) return json({ error: "rate_limited" }, 429);

  const parsed = createClassSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;

  const inviteCode = makeInviteCode(6);
  const coCode = makeInviteCode(8);
  const color = COVER_COLORS.includes(d.coverColor as (typeof COVER_COLORS)[number]) ? d.coverColor! : COVER_COLORS[0];

  const defaultMax = Math.min(maxStudents, d.maxStudents ?? 40);
  const [cls] = await db<{ id: string; invite_code: string; co_teacher_code: string }[]>`
    INSERT INTO classes (name, description, level_id, cover_color, max_students, join_mode, invite_code, co_teacher_code, teacher_id)
    VALUES (
      ${cleanText(d.name, 80)},
      ${d.description ? cleanText(d.description, 400) : null},
      ${d.levelId ?? null},
      ${color},
      ${defaultMax},
      ${d.joinMode ?? "open"},
      ${inviteCode},
      ${coCode},
      ${user.id}
    )
    RETURNING id, invite_code, co_teacher_code`;

  await db`
    INSERT INTO class_members (class_id, user_id, role, member_role, status)
    VALUES (${cls.id}, ${user.id}, 'teacher', 'teacher', 'active')
    ON CONFLICT DO NOTHING`;
  await recordRateLimit(user.id, "create_class");
  await logClassAudit(cls.id, user.id, "class_created", cls.id, { name: d.name });

  return json({ ok: true, id: cls.id, inviteCode: cls.invite_code, coTeacherCode: cls.co_teacher_code });
}
