import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { getClassAccess, logClassAudit } from "@/lib/class-auth";
import { cleanText, COVER_COLORS, makeInviteCode } from "@/lib/invite";
import { sendPushToUsers } from "@/lib/push";

export const dynamic = "force-dynamic";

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

  const [cls] = await db<{
    id: string; name: string; description: string | null; level_id: string | null;
    cover_color: string; max_students: number; join_mode: string; schedule_note: string | null;
    invite_code: string | null; co_teacher_code: string | null; teacher_id: string;
    archived_at: string | null; created_at: string;
  }[]>`
    SELECT id, name, description, level_id, cover_color, max_students, join_mode, schedule_note,
           invite_code, co_teacher_code, teacher_id, archived_at::text, created_at::text
    FROM classes WHERE id = ${classId}`;
  if (!cls) return json({ error: "not_found" }, 404);

  // KHÔNG bao giờ trả email hay thông tin phụ huynh của học viên cho giáo viên
  const members = await db`
    SELECT
      cm.user_id, cm.role, COALESCE(cm.member_role, cm.role) AS member_role,
      cm.status, cm.nickname, cm.joined_at::text,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(cm.user_id, 1, 4)) AS display_name,
      p.avatar_data, p.xp, p.streak, p.total_minutes, p.is_minor,
      to_char(p.last_practice_date, 'YYYY-MM-DD') AS last_practice_date,
      (SELECT count(*)::int FROM lesson_progress lp WHERE lp.user_id = cm.user_id AND lp.status = 'completed') AS lessons_done,
      COALESCE((SELECT sum(ps.minutes)::int FROM practice_sessions ps WHERE ps.user_id = cm.user_id AND ps.practice_date >= CURRENT_DATE - interval '7 days'), 0) AS minutes_7d,
      (SELECT round(avg(s.grade))::int FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE a.class_id = ${classId} AND s.user_id = cm.user_id AND s.grade IS NOT NULL) AS avg_grade
    FROM class_members cm
    JOIN profiles p ON p.user_id = cm.user_id
    WHERE cm.class_id = ${classId} AND cm.status IN ('active', 'pending')
    ORDER BY (cm.status = 'pending') DESC, cm.role DESC, cm.joined_at ASC`;

  const assignments = await db`
    SELECT id, title, song_id, lesson_id, target_bpm, instructions, max_attempts, target_user_ids,
           to_char(due_date, 'YYYY-MM-DD') AS due_date, created_at::text
    FROM assignments WHERE class_id = ${classId} ORDER BY created_at DESC`;

  const submissions = await db`
    SELECT
      s.id, s.assignment_id, s.user_id, s.recording_id, s.grade,
      s.rubric_pitch, s.rubric_rhythm, s.rubric_tone, s.rubric_posture,
      s.feedback_note, s.graded_at::text, s.attempt_count, s.anonymous_label,
      s.created_at::text,
      COALESCE(s.anonymous_label, NULLIF(trim(p.display_name), ''), 'Violinist') AS student_name,
      (SELECT count(*)::int FROM comments c WHERE c.submission_id = s.id) AS comments_count
    FROM submissions s
    JOIN assignments a ON a.id = s.assignment_id
    JOIN profiles p ON p.user_id = s.user_id
    WHERE a.class_id = ${classId}
    ORDER BY (s.grade IS NULL) DESC, s.created_at DESC`;

  const announcements = await db`
    SELECT ca.id, ca.body, ca.pinned, ca.created_at::text,
           COALESCE(NULLIF(trim(p.display_name), ''), 'Teacher') AS author_name
    FROM class_announcements ca
    JOIN profiles p ON p.user_id = ca.author_id
    WHERE ca.class_id = ${classId}
    ORDER BY ca.pinned DESC, ca.created_at DESC LIMIT 50`;

  const events = await db`
    SELECT id, title, note, duration_min, starts_at::text
    FROM class_events WHERE class_id = ${classId} ORDER BY starts_at ASC LIMIT 80`;

  const attendance = await db`
    SELECT att.event_id, att.user_id, att.status
    FROM class_attendance att
    JOIN class_events ev ON ev.id = att.event_id
    WHERE ev.class_id = ${classId}`;

  const audit = await db`
    SELECT au.id, au.action, au.target_id, au.meta, au.at::text,
           COALESCE(NULLIF(trim(p.display_name), ''), 'Teacher') AS actor_name
    FROM class_audit au
    JOIN profiles p ON p.user_id = au.actor_id
    WHERE au.class_id = ${classId}
    ORDER BY au.at DESC LIMIT 100`;

  return json({
    classInfo: {
      ...cls,
      co_teacher_code: access.isOwner ? cls.co_teacher_code : null,
      isOwner: access.isOwner,
    },
    members,
    assignments,
    submissions,
    announcements,
    events,
    attendance,
    audit,
  });
}

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("settings"),
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().max(400).nullable().optional(),
    levelId: z.string().max(16).nullable().optional(),
    coverColor: z.string().max(16).optional(),
    maxStudents: z.number().int().min(1).max(200).optional(),
    joinMode: z.enum(["open", "approval", "closed"]).optional(),
    scheduleNote: z.string().max(200).nullable().optional(),
  }),
  z.object({ action: z.literal("rotateCode") }),
  z.object({ action: z.literal("revokeCode") }),
  z.object({ action: z.literal("rotateCoTeacherCode") }),
  z.object({ action: z.literal("archive") }),
  z.object({ action: z.literal("restore") }),
  z.object({ action: z.literal("transfer"), newOwnerId: z.string().min(1) }),
  z.object({ action: z.literal("approveMember"), userId: z.string().min(1) }),
  z.object({ action: z.literal("rejectMember"), userId: z.string().min(1) }),
  z.object({ action: z.literal("removeMember"), userId: z.string().min(1) }),
  z.object({ action: z.literal("setNickname"), userId: z.string().min(1), nickname: z.string().max(60).nullable() }),
  z.object({ action: z.literal("remindStudent"), userId: z.string().min(1), message: z.string().max(160).optional() }),
  z.object({
    action: z.literal("createAssignment"),
    title: z.string().trim().min(2).max(100),
    songId: z.string().max(60).nullable().optional(),
    lessonId: z.string().max(60).nullable().optional(),
    targetBpm: z.number().int().min(40).max(220).nullable().optional(),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    instructions: z.string().max(500).nullable().optional(),
    maxAttempts: z.number().int().min(1).max(20).optional(),
  }),
  z.object({ action: z.literal("deleteAssignment"), assignmentId: z.string().uuid() }),
  z.object({ action: z.literal("cloneAssignment"), assignmentId: z.string().uuid(), targetClassId: z.string().uuid() }),
  z.object({
    action: z.literal("gradeSubmission"),
    submissionId: z.string().uuid(),
    pitch: z.number().int().min(0).max(25),
    rhythm: z.number().int().min(0).max(25),
    tone: z.number().int().min(0).max(25),
    posture: z.number().int().min(0).max(25),
    feedbackNote: z.string().max(800).nullable().optional(),
  }),
  z.object({
    action: z.literal("createEvent"),
    title: z.string().trim().min(2).max(100),
    startsAt: z.string().min(10),
    durationMin: z.number().int().min(15).max(240).optional(),
    note: z.string().max(300).nullable().optional(),
    repeatWeeks: z.number().int().min(1).max(16).optional(),
  }),
  z.object({
    action: z.literal("setAttendance"),
    eventId: z.string().uuid(),
    userId: z.string().min(1),
    status: z.enum(["present", "absent", "late", "excused"]),
  }),
  z.object({ action: z.literal("postAnnouncement"), body: z.string().trim().min(1).max(1000), pinned: z.boolean().optional() }),
  z.object({ action: z.literal("togglePinAnnouncement"), announcementId: z.string().uuid(), pinned: z.boolean() }),
  z.object({ action: z.literal("deleteAnnouncement"), announcementId: z.string().uuid() }),
]);

export async function PATCH(req: Request, { params }: { params: Promise<{ classId: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { classId } = await params;
  if (!z.string().uuid().safeParse(classId).success) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [profRole] = await db<{ role: string }[]>`SELECT role FROM profiles WHERE user_id = ${user.id}`;
  if (profRole?.role !== "teacher") return json({ error: "forbidden" }, 403);

  const access = await getClassAccess(classId, user.id);
  if (!access || !access.isStaff) return json({ error: "forbidden" }, 403);

  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;

  if (d.action === "settings") {
    const upd: Record<string, unknown> = {};
    if (d.name !== undefined) upd.name = cleanText(d.name, 80);
    if (d.description !== undefined) upd.description = d.description ? cleanText(d.description, 400) : null;
    if (d.levelId !== undefined) upd.level_id = d.levelId;
    if (d.coverColor && COVER_COLORS.includes(d.coverColor as (typeof COVER_COLORS)[number])) upd.cover_color = d.coverColor;
    if (d.maxStudents !== undefined) upd.max_students = d.maxStudents;
    if (d.joinMode !== undefined) upd.join_mode = d.joinMode;
    if (d.scheduleNote !== undefined) upd.schedule_note = d.scheduleNote ? cleanText(d.scheduleNote, 200) : null;
    if (Object.keys(upd).length > 0) {
      await db`UPDATE classes SET ${db(upd)} WHERE id = ${classId}`;
      await logClassAudit(classId, user.id, "settings_updated", classId);
    }
    return json({ ok: true });
  }

  if (d.action === "rotateCode") {
    const code = makeInviteCode(6);
    await db`UPDATE classes SET invite_code = ${code} WHERE id = ${classId}`;
    await logClassAudit(classId, user.id, "code_rotated", classId);
    return json({ ok: true, inviteCode: code });
  }

  if (d.action === "revokeCode") {
    await db`UPDATE classes SET invite_code = ${makeInviteCode(10)}, join_mode = 'closed' WHERE id = ${classId}`;
    await logClassAudit(classId, user.id, "code_revoked", classId);
    return json({ ok: true });
  }

  if (d.action === "rotateCoTeacherCode") {
    if (!access.isOwner) return json({ error: "forbidden" }, 403);
    const code = makeInviteCode(8);
    await db`UPDATE classes SET co_teacher_code = ${code} WHERE id = ${classId}`;
    await logClassAudit(classId, user.id, "co_teacher_code_rotated", classId);
    return json({ ok: true, coTeacherCode: code });
  }

  if (d.action === "archive") {
    if (!access.isOwner) return json({ error: "forbidden" }, 403);
    await db`UPDATE classes SET archived_at = now(), join_mode = 'closed' WHERE id = ${classId}`;
    await logClassAudit(classId, user.id, "class_archived", classId);
    return json({ ok: true });
  }

  if (d.action === "restore") {
    if (!access.isOwner) return json({ error: "forbidden" }, 403);
    await db`UPDATE classes SET archived_at = NULL WHERE id = ${classId}`;
    await logClassAudit(classId, user.id, "class_restored", classId);
    return json({ ok: true });
  }

  if (d.action === "transfer") {
    if (!access.isOwner) return json({ error: "forbidden" }, 403);
    const [target] = await db<{ role: string }[]>`SELECT role FROM profiles WHERE user_id = ${d.newOwnerId}`;
    if (!target || target.role !== "teacher") return json({ error: "invalid_target" }, 400);
    await db.begin(async (tx) => {
      await tx`UPDATE classes SET teacher_id = ${d.newOwnerId} WHERE id = ${classId}`;
      await tx`
        INSERT INTO class_members (class_id, user_id, role, member_role, status)
        VALUES (${classId}, ${d.newOwnerId}, 'teacher', 'teacher', 'active')
        ON CONFLICT (class_id, user_id) DO UPDATE SET role = 'teacher', member_role = 'teacher', status = 'active'`;
      await tx`UPDATE class_members SET member_role = 'co_teacher' WHERE class_id = ${classId} AND user_id = ${user.id}`;
    });
    await logClassAudit(classId, user.id, "class_transferred", d.newOwnerId);
    return json({ ok: true });
  }

  if (d.action === "approveMember") {
    const [mem] = await db<{ status: string }[]>`
      SELECT status FROM class_members WHERE class_id = ${classId} AND user_id = ${d.userId}`;
    if (!mem || mem.status !== "pending") return json({ error: "not_found" }, 404);
    const [cls] = await db<{ max_students: number; teacher_id: string }[]>`SELECT max_students, teacher_id FROM classes WHERE id = ${classId}`;
    const [tp] = await db<{ verified: boolean }[]>`SELECT verified FROM teacher_profiles WHERE user_id = ${cls.teacher_id}`;
    const isVerified = !!tp?.verified;
    const [stProf] = await db<{ is_minor: boolean }[]>`SELECT is_minor FROM profiles WHERE user_id = ${d.userId}`;
    if (stProf?.is_minor && !isVerified) return json({ error: "teacher_unverified_for_minor" }, 403);
    const [cnt] = await db<{ cnt: number }[]>`
      SELECT count(*)::int AS cnt FROM class_members WHERE class_id = ${classId} AND role = 'student' AND status = 'active'`;
    const maxAllowed = isVerified ? cls.max_students : Math.min(cls.max_students, 15);
    if ((cnt?.cnt ?? 0) >= maxAllowed) return json({ error: "class_full" }, 409);
    await db`UPDATE class_members SET status = 'active' WHERE class_id = ${classId} AND user_id = ${d.userId} AND status = 'pending'`;
    await logClassAudit(classId, user.id, "member_approved", d.userId);
    return json({ ok: true });
  }

  if (d.action === "rejectMember" || d.action === "removeMember") {
    if (d.userId === access.teacherId) return json({ error: "cannot_remove_owner" }, 400);
    await db`UPDATE class_members SET status = 'removed' WHERE class_id = ${classId} AND user_id = ${d.userId}`;
    await logClassAudit(classId, user.id, d.action === "rejectMember" ? "member_rejected" : "member_removed", d.userId);
    return json({ ok: true });
  }

  if (d.action === "setNickname") {
    const nick = d.nickname ? cleanText(d.nickname, 60) : null;
    await db`UPDATE class_members SET nickname = ${nick} WHERE class_id = ${classId} AND user_id = ${d.userId}`;
    await logClassAudit(classId, user.id, "nickname_updated", d.userId);
    return json({ ok: true });
  }

  if (d.action === "remindStudent") {
    const [mem] = await db<{ status: string }[]>`
      SELECT status FROM class_members WHERE class_id = ${classId} AND user_id = ${d.userId}`;
    if (!mem || mem.status !== "active") return json({ error: "not_found" }, 404);
    const [rl] = await db<{ cnt: number }[]>`
      SELECT count(*)::int AS cnt FROM class_audit
      WHERE class_id = ${classId} AND action = 'student_reminded' AND target_id = ${d.userId}
        AND at >= CURRENT_DATE`;
    if ((rl?.cnt ?? 0) >= 3) return json({ error: "rate_limited" }, 429);
    const [cls] = await db<{ name: string }[]>`SELECT name FROM classes WHERE id = ${classId}`;
    const rawMsg = cleanText(d.message ?? "Đừng quên luyện tập violin hôm nay nhé!", 140);
    const fullMsg = `[${cls?.name ?? "Violit"}] ${rawMsg}`.slice(0, 180);
    void sendPushToUsers(
      [d.userId],
      { title: "Lời nhắc từ giáo viên", body: fullMsg, url: `/classes/${classId}` },
      { title: "Reminder from your teacher", body: fullMsg, url: `/classes/${classId}` },
    );
    await logClassAudit(classId, user.id, "student_reminded", d.userId);
    return json({ ok: true });
  }

  if (d.action === "createAssignment") {
    const [row] = await db<{ id: string }[]>`
      INSERT INTO assignments (class_id, title, song_id, lesson_id, target_bpm, due_date, instructions, max_attempts)
      VALUES (
        ${classId},
        ${cleanText(d.title, 100)},
        ${d.songId ?? null},
        ${d.lessonId ?? null},
        ${d.targetBpm ?? null},
        ${d.dueDate ?? null},
        ${d.instructions ? cleanText(d.instructions, 500) : null},
        ${d.maxAttempts ?? 3}
      )
      RETURNING id`;
    const students = await db<{ user_id: string }[]>`
      SELECT user_id FROM class_members WHERE class_id = ${classId} AND role = 'student' AND status = 'active'`;
    void sendPushToUsers(
      students.map((s) => s.user_id),
      { title: "Bài tập mới trong lớp", body: d.title, url: `/classes/${classId}` },
      { title: "New class assignment", body: d.title, url: `/classes/${classId}` },
    );
    await logClassAudit(classId, user.id, "assignment_created", row.id, { title: d.title });
    return json({ ok: true, id: row.id });
  }

  if (d.action === "deleteAssignment") {
    const [a] = await db<{ id: string }[]>`SELECT id FROM assignments WHERE id = ${d.assignmentId} AND class_id = ${classId}`;
    if (!a) return json({ error: "not_found" }, 404);
    await db.begin(async (tx) => {
      await tx`DELETE FROM comments WHERE submission_id IN (SELECT id FROM submissions WHERE assignment_id = ${d.assignmentId})`;
      await tx`DELETE FROM submissions WHERE assignment_id = ${d.assignmentId}`;
      await tx`DELETE FROM assignments WHERE id = ${d.assignmentId}`;
    });
    await logClassAudit(classId, user.id, "assignment_deleted", d.assignmentId);
    return json({ ok: true });
  }

  if (d.action === "cloneAssignment") {
    const targetAccess = await getClassAccess(d.targetClassId, user.id);
    if (!targetAccess || !targetAccess.isStaff) return json({ error: "forbidden" }, 403);
    const [src] = await db<{
      title: string; song_id: string | null; lesson_id: string | null; target_bpm: number | null; instructions: string | null; max_attempts: number;
    }[]>`SELECT title, song_id, lesson_id, target_bpm, instructions, max_attempts FROM assignments WHERE id = ${d.assignmentId} AND class_id = ${classId}`;
    if (!src) return json({ error: "not_found" }, 404);
    const [row] = await db<{ id: string }[]>`
      INSERT INTO assignments (class_id, title, song_id, lesson_id, target_bpm, instructions, max_attempts)
      VALUES (${d.targetClassId}, ${src.title}, ${src.song_id}, ${src.lesson_id}, ${src.target_bpm}, ${src.instructions}, ${src.max_attempts})
      RETURNING id`;
    await logClassAudit(d.targetClassId, user.id, "assignment_cloned", row.id);
    return json({ ok: true, id: row.id });
  }

  if (d.action === "gradeSubmission") {
    const [sub] = await db<{ id: string; user_id: string; title: string }[]>`
      SELECT s.id, s.user_id, a.title
      FROM submissions s
      JOIN assignments a ON a.id = s.assignment_id
      WHERE s.id = ${d.submissionId} AND a.class_id = ${classId}`;
    if (!sub) return json({ error: "not_found" }, 404);
    const total = d.pitch + d.rhythm + d.tone + d.posture;
    await db`
      UPDATE submissions
      SET grade = ${total},
          rubric_pitch = ${d.pitch},
          rubric_rhythm = ${d.rhythm},
          rubric_tone = ${d.tone},
          rubric_posture = ${d.posture},
          feedback_note = ${d.feedbackNote ? cleanText(d.feedbackNote, 800) : null},
          graded_at = now()
      WHERE id = ${d.submissionId}`;
    void sendPushToUsers(
      [sub.user_id],
      { title: "Bài nộp đã được chấm", body: `${sub.title}: ${total}/100`, url: `/classes/${classId}` },
      { title: "Submission graded", body: `${sub.title}: ${total}/100`, url: `/classes/${classId}` },
    );
    await logClassAudit(classId, user.id, "submission_graded", d.submissionId, { grade: total });
    return json({ ok: true, grade: total });
  }

  if (d.action === "createEvent") {
    const startMs = Date.parse(d.startsAt);
    if (!Number.isFinite(startMs)) return json({ error: "bad_request" }, 400);
    const weeks = d.repeatWeeks ?? 1;
    for (let w = 0; w < weeks; w++) {
      const dt = new Date(startMs + w * 7 * 86400000);
      await db`
        INSERT INTO class_events (class_id, starts_at, duration_min, title, note)
        VALUES (${classId}, ${dt.toISOString()}::timestamptz, ${d.durationMin ?? 60}, ${cleanText(d.title, 100)}, ${d.note ? cleanText(d.note, 300) : null})`;
    }
    await logClassAudit(classId, user.id, "event_created", classId, { title: d.title, weeks });
    return json({ ok: true });
  }

  if (d.action === "setAttendance") {
    const [ev] = await db<{ id: string }[]>`SELECT id FROM class_events WHERE id = ${d.eventId} AND class_id = ${classId}`;
    if (!ev) return json({ error: "not_found" }, 404);
    const [mem] = await db<{ status: string }[]>`
      SELECT status FROM class_members WHERE class_id = ${classId} AND user_id = ${d.userId}`;
    if (!mem || mem.status !== "active") return json({ error: "not_found" }, 404);
    await db`
      INSERT INTO class_attendance (event_id, user_id, status, updated_at)
      VALUES (${d.eventId}, ${d.userId}, ${d.status}, now())
      ON CONFLICT (event_id, user_id) DO UPDATE SET status = EXCLUDED.status, updated_at = now()`;
    return json({ ok: true });
  }

  if (d.action === "postAnnouncement") {
    const [row] = await db<{ id: string }[]>`
      INSERT INTO class_announcements (class_id, author_id, body, pinned)
      VALUES (${classId}, ${user.id}, ${cleanText(d.body, 1000)}, ${!!d.pinned})
      RETURNING id`;
    const students = await db<{ user_id: string }[]>`
      SELECT user_id FROM class_members WHERE class_id = ${classId} AND role = 'student' AND status = 'active'`;
    void sendPushToUsers(
      students.map((s) => s.user_id),
      { title: "Thông báo lớp học mới", body: d.body.slice(0, 80), url: `/classes/${classId}` },
      { title: "New class announcement", body: d.body.slice(0, 80), url: `/classes/${classId}` },
    );
    await logClassAudit(classId, user.id, "announcement_posted", row.id);
    return json({ ok: true, id: row.id });
  }

  if (d.action === "togglePinAnnouncement") {
    await db`UPDATE class_announcements SET pinned = ${d.pinned} WHERE id = ${d.announcementId} AND class_id = ${classId}`;
    return json({ ok: true });
  }

  if (d.action === "deleteAnnouncement") {
    await db`DELETE FROM class_announcements WHERE id = ${d.announcementId} AND class_id = ${classId}`;
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
