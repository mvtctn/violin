import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { cleanPublic } from "@/lib/invite";
import { canEditMix, canManageProject, getEnsembleAccess, getEnsembleLimits } from "@/lib/ensemble-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { projectId } = await params;
  if (!z.string().uuid().safeParse(projectId).success) return json({ error: "not_found" }, 404);

  const access = await getEnsembleAccess(projectId, user.id);
  if (!access) return json({ error: "not_found" }, 404);

  const db = sql();
  const [proj] = await db`
    SELECT id, song_id, title, description, owner_id,
      CASE WHEN owner_id = ${user.id} THEN invite_code ELSE NULL END AS invite_code,
      tempo_bpm, key_shift, time_sig, sample_rate, mix, mix_version,
      status, visibility, allow_minors, class_id, created_at::text, updated_at::text
    FROM ensemble_projects WHERE id = ${projectId}`;
  if (!proj) return json({ error: "not_found" }, 404);

  const [parts, members, takes, clips, comments, exportsList, legacyTracks, limits] = await Promise.all([
    db`
      SELECT id, code, label, instrument, assigned_user_id, guide_enabled, sort_order
      FROM ensemble_parts WHERE project_id = ${projectId} ORDER BY sort_order ASC, created_at ASC`,
    db`
      SELECT em.user_id, em.role, em.status, em.joined_at::text, em.last_seen_at::text,
        CASE WHEN p.show_on_leaderboard OR em.user_id = ${user.id} OR ${access.role === "owner"}
          THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(em.user_id, 1, 4))
          ELSE 'Violinist #' || substr(em.user_id, 1, 4) END AS display_name,
        p.avatar_data, p.is_minor,
        EXISTS (SELECT 1 FROM user_blocks b WHERE b.blocker_id = ${user.id} AND b.blocked_id = em.user_id) AS blocked,
        (em.last_seen_at IS NOT NULL AND em.last_seen_at >= now() - interval '45 seconds') AS online
      FROM ensemble_members em
      JOIN profiles p ON p.user_id = em.user_id
      WHERE em.project_id = ${projectId} AND em.status = 'active'
      ORDER BY (em.role = 'owner') DESC, em.joined_at ASC`,
    db`
      SELECT id, part_id, user_id, recording_id, mime, duration_ms, size_bytes, tempo_bpm, latency_ms,
        peaks, is_selected, note, upload_complete, created_at::text
      FROM ensemble_takes
      WHERE project_id = ${projectId} AND upload_complete = true
      ORDER BY created_at DESC LIMIT 120`,
    db`
      SELECT id, part_id, take_id, start_ms, in_ms, out_ms, gain_db, fade_in_ms, fade_out_ms, muted, sort_order
      FROM ensemble_clips WHERE project_id = ${projectId} ORDER BY part_id, start_ms ASC, sort_order ASC`,
    db`
      SELECT c.id, c.part_id, c.at_ms, c.author_id, c.body, c.resolved, c.created_at::text,
        COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist') AS author_name
      FROM ensemble_comments c
      JOIN profiles p ON p.user_id = c.author_id
      WHERE c.project_id = ${projectId}
        AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE b.blocker_id = ${user.id} AND b.blocked_id = c.author_id)
      ORDER BY c.at_ms ASC, c.created_at ASC LIMIT 200`,
    db`
      SELECT id, format, label, mime, size_bytes, duration_ms, created_by, created_at::text
      FROM ensemble_exports WHERE project_id = ${projectId} ORDER BY created_at DESC LIMIT 30`,
    db`
      SELECT t.id, t.user_id, t.part, t.recording_id,
        COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(t.user_id, 1, 4)) AS name
      FROM ensemble_tracks t JOIN profiles p ON p.user_id = t.user_id
      WHERE t.project_id = ${projectId} ORDER BY t.part ASC`,
    getEnsembleLimits(),
  ]);

  const [usedRow] = await db<{ total: number }[]>`
    SELECT COALESCE(sum(size_bytes), 0)::int AS total FROM ensemble_takes WHERE project_id = ${projectId}`;

  return json({
    project: { ...proj, myRole: access.role, myUserId: user.id, isOwner: access.role === "owner" },
    parts,
    members,
    takes,
    clips,
    comments,
    exports: exportsList,
    tracks: legacyTracks,
    limits,
    projectUsedBytes: usedRow?.total ?? 0,
  });
}

const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("heartbeat") }),
  z.object({
    action: z.literal("saveMix"),
    expectedVersion: z.number().int().min(1),
    mix: z.record(z.string(), z.unknown()),
    clips: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          partId: z.string().uuid(),
          takeId: z.string().uuid(),
          startMs: z.number().int().min(0).max(3_600_000),
          inMs: z.number().int().min(0).max(3_600_000),
          outMs: z.number().int().min(1).max(3_600_000),
          gainDb: z.number().min(-48).max(18),
          fadeInMs: z.number().int().min(0).max(10_000),
          fadeOutMs: z.number().int().min(0).max(10_000),
          muted: z.boolean(),
          sortOrder: z.number().int().min(0).max(500).optional(),
        }),
      )
      .max(200)
      .optional(),
  }),
  z.object({
    action: z.literal("updateSettings"),
    title: z.string().trim().min(2).max(100).optional(),
    description: z.string().max(400).optional(),
    tempoBpm: z.number().int().min(40).max(220).optional(),
    keyShift: z.number().int().min(-12).max(12).optional(),
    timeSig: z.string().max(10).optional(),
    visibility: z.enum(["private", "members", "link"]).optional(),
    status: z.enum(["open", "locked", "archived"]).optional(),
  }),
  z.object({
    action: z.literal("addPart"),
    code: z.string().trim().min(1).max(32),
    label: z.string().trim().min(1).max(40),
    instrument: z.enum(["violin", "viola", "cello", "piano", "bass", "voice", "custom"]),
  }),
  z.object({ action: z.literal("assignPart"), partId: z.string().uuid(), userId: z.string().nullable() }),
  z.object({ action: z.literal("deletePart"), partId: z.string().uuid() }),
  z.object({ action: z.literal("setMemberRole"), userId: z.string().min(1), role: z.enum(["editor", "performer", "listener"]) }),
  z.object({ action: z.literal("removeMember"), userId: z.string().min(1) }),
  z.object({
    action: z.literal("addComment"),
    partId: z.string().uuid().nullable().optional(),
    atMs: z.number().int().min(0).max(3_600_000),
    body: z.string().trim().min(1).max(500),
  }),
  z.object({ action: z.literal("deleteComment"), commentId: z.string().uuid() }),
  z.object({ action: z.literal("toggleCommentResolved"), commentId: z.string().uuid(), resolved: z.boolean() }),
]);

export async function PATCH(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { projectId } = await params;
  if (!z.string().uuid().safeParse(projectId).success) return json({ error: "not_found" }, 404);

  const access = await getEnsembleAccess(projectId, user.id);
  if (!access) return json({ error: "not_found" }, 404);

  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;
  const db = sql();

  if (d.action === "heartbeat") {
    await db`
      INSERT INTO ensemble_members (project_id, user_id, role, status, last_seen_at)
      VALUES (${projectId}, ${user.id}, ${access.role}, 'active', now())
      ON CONFLICT (project_id, user_id) DO UPDATE SET last_seen_at = now()`;
    return json({ ok: true });
  }

  if (d.action === "addComment") {
    const [row] = await db<{ id: string }[]>`
      INSERT INTO ensemble_comments (project_id, part_id, at_ms, author_id, body)
      VALUES (${projectId}, ${d.partId ?? null}, ${d.atMs}, ${user.id}, ${cleanPublic(d.body, 500)})
      RETURNING id`;
    return json({ ok: true, id: row.id });
  }

  if (d.action === "deleteComment") {
    // Người viết xóa bình luận của mình, chủ dự án xóa được mọi bình luận
    await db`
      DELETE FROM ensemble_comments
      WHERE id = ${d.commentId} AND project_id = ${projectId} AND (author_id = ${user.id} OR ${access.role === "owner"})`;
    return json({ ok: true });
  }

  if (d.action === "toggleCommentResolved") {
    if (!canEditMix(access)) return json({ error: "forbidden" }, 403);
    await db`UPDATE ensemble_comments SET resolved = ${d.resolved} WHERE id = ${d.commentId} AND project_id = ${projectId}`;
    return json({ ok: true });
  }

  if (d.action === "saveMix") {
    if (!canEditMix(access)) return json({ error: "forbidden" }, 403);

    const result = await db.begin(async (tx) => {
      const [updated] = await tx<{ mix_version: number }[]>`
        UPDATE ensemble_projects
        SET mix = ${JSON.stringify(d.mix)}::text::jsonb, mix_version = mix_version + 1, updated_at = now()
        WHERE id = ${projectId} AND mix_version = ${d.expectedVersion}
        RETURNING mix_version`;
      if (!updated) {
        const [cur] = await tx<{ mix_version: number }[]>`SELECT mix_version FROM ensemble_projects WHERE id = ${projectId}`;
        return { conflict: cur?.mix_version ?? d.expectedVersion + 1 as number };
      }

      if (d.clips) {
        if (d.clips.length > 0) {
          const validParts = new Set(
            (await tx<{ id: string }[]>`SELECT id FROM ensemble_parts WHERE project_id = ${projectId}`).map((r) => r.id),
          );
          const validTakes = new Set(
            (await tx<{ id: string }[]>`SELECT id FROM ensemble_takes WHERE project_id = ${projectId} AND upload_complete = true`).map((r) => r.id),
          );
          for (const c of d.clips) {
            if (!validParts.has(c.partId) || !validTakes.has(c.takeId)) {
              throw new Error("INVALID_CLIP_REF");
            }
          }
        }
        await tx`DELETE FROM ensemble_clips WHERE project_id = ${projectId}`;
        for (let i = 0; i < d.clips.length; i++) {
          const c = d.clips[i];
          await tx`
            INSERT INTO ensemble_clips (project_id, part_id, take_id, start_ms, in_ms, out_ms, gain_db, fade_in_ms, fade_out_ms, muted, sort_order)
            VALUES (${projectId}, ${c.partId}, ${c.takeId}, ${c.startMs}, ${c.inMs}, ${c.outMs}, ${c.gainDb}, ${c.fadeInMs}, ${c.fadeOutMs}, ${c.muted}, ${c.sortOrder ?? i})`;
        }
      }
      return { ok: true, mixVersion: updated.mix_version };
    }).catch((err: unknown) => {
      if (err instanceof Error && err.message === "INVALID_CLIP_REF") return { invalidClip: true };
      throw err;
    });

    if ("invalidClip" in result) return json({ error: "invalid_clip_ref" }, 400);
    if ("conflict" in result) return json({ error: "version_conflict", currentVersion: result.conflict }, 409);
    return json(result);
  }

  // Owner-only project management
  if (!canManageProject(access)) return json({ error: "forbidden" }, 403);

  if (d.action === "updateSettings") {
    const upd: Record<string, unknown> = { updated_at: new Date() };
    if (d.title !== undefined) upd.title = cleanPublic(d.title, 100);
    if (d.description !== undefined) upd.description = cleanPublic(d.description, 400);
    if (d.tempoBpm !== undefined) upd.tempo_bpm = d.tempoBpm;
    if (d.keyShift !== undefined) upd.key_shift = d.keyShift;
    if (d.timeSig !== undefined) upd.time_sig = d.timeSig;
    if (d.visibility !== undefined) upd.visibility = d.visibility;
    if (d.status !== undefined) upd.status = d.status;
    await db`UPDATE ensemble_projects SET ${db(upd)} WHERE id = ${projectId}`;
    return json({ ok: true });
  }

  if (d.action === "addPart") {
    const [row] = await db<{ id: string }[]>`
      INSERT INTO ensemble_parts (project_id, code, label, instrument, sort_order)
      VALUES (
        ${projectId}, ${d.code.toLowerCase()}, ${cleanPublic(d.label, 40)}, ${d.instrument},
        COALESCE((SELECT max(sort_order) + 1 FROM ensemble_parts WHERE project_id = ${projectId}), 1)
      )
      ON CONFLICT (project_id, code) DO UPDATE SET label = EXCLUDED.label, instrument = EXCLUDED.instrument
      RETURNING id`;
    return json({ ok: true, id: row.id });
  }

  if (d.action === "assignPart") {
    await db`UPDATE ensemble_parts SET assigned_user_id = ${d.userId} WHERE id = ${d.partId} AND project_id = ${projectId}`;
    return json({ ok: true });
  }

  if (d.action === "deletePart") {
    await db.begin(async (tx) => {
      await tx`DELETE FROM ensemble_clips WHERE part_id = ${d.partId} AND project_id = ${projectId}`;
      await tx`DELETE FROM ensemble_take_chunks WHERE take_id IN (SELECT id FROM ensemble_takes WHERE part_id = ${d.partId} AND project_id = ${projectId})`;
      await tx`DELETE FROM ensemble_takes WHERE part_id = ${d.partId} AND project_id = ${projectId}`;
      await tx`DELETE FROM ensemble_parts WHERE id = ${d.partId} AND project_id = ${projectId}`;
    });
    return json({ ok: true });
  }

  if (d.action === "setMemberRole") {
    if (d.userId === access.ownerId) return json({ error: "cannot_modify_owner" }, 400);
    await db`
      UPDATE ensemble_members SET role = ${d.role}
      WHERE project_id = ${projectId} AND user_id = ${d.userId}`;
    return json({ ok: true });
  }

  if (d.action === "removeMember") {
    if (d.userId === access.ownerId) return json({ error: "cannot_modify_owner" }, 400);
    await db`
      UPDATE ensemble_members SET status = 'removed'
      WHERE project_id = ${projectId} AND user_id = ${d.userId}`;
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
