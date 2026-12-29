import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { takeRateLimit } from "@/lib/class-auth";
import { getLimits } from "@/lib/flags";
import { award, touchPractice } from "@/lib/progress";

export const dynamic = "force-dynamic";
const QUOTA_BYTES = 20 * 1024 * 1024;
const MIMES = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"];

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const db = sql();
  const rows = await db<{
    id: string;
    lesson_id: string | null;
    song_id: string | null;
    title: string;
    mime: string;
    duration_ms: number;
    size_bytes: number;
    created_at: string;
    recital_id: string | null;
    share_code: string | null;
    recital_active: boolean | null;
    pitch_score: number | null;
    rhythm_score: number | null;
    tone_score: number | null;
  }[]>`
    SELECT
      r.id, r.lesson_id, r.song_id, r.title, r.mime, r.duration_ms, r.size_bytes, to_char(r.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
      rc.id AS recital_id, rc.share_code, rc.is_public AS recital_active,
      rf.pitch_score, rf.rhythm_score, rf.tone_score
    FROM recordings r
    LEFT JOIN LATERAL (
      SELECT id, share_code, is_public FROM recitals WHERE recording_id = r.id ORDER BY created_at DESC LIMIT 1
    ) rc ON true
    LEFT JOIN LATERAL (
      SELECT pitch_score, rhythm_score, tone_score FROM recording_feedback WHERE recording_id = r.id ORDER BY created_at DESC LIMIT 1
    ) rf ON true
    WHERE r.user_id = ${user.id}
    ORDER BY r.created_at DESC
    LIMIT 50`;

  const [sumRow] = await db<{ total: number }[]>`
    SELECT COALESCE(sum(size_bytes), 0)::int AS total FROM recordings WHERE user_id = ${user.id}`;

  return json({
    items: rows,
    usedBytes: sumRow?.total ?? 0,
    quotaBytes: QUOTA_BYTES,
  });
}

/** Tải bản ghi âm lên (body là nhị phân audio). Metadata trong query string. */
export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!MIMES.includes(mime)) return json({ error: "unsupported_media_type" }, 415);
  const MAX = (await getLimits()).maxRecordingBytes;
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX) return json({ error: "too_large" }, 413);
  const buf = Buffer.from(await req.arrayBuffer());
  if (!buf.length || buf.length > MAX) return json({ error: "too_large" }, 413);
  const url = new URL(req.url);
  const title = (url.searchParams.get("title") ?? "Bản ghi").slice(0, 80);
  const lessonId = url.searchParams.get("lessonId")?.slice(0, 40) || null;
  const songId = url.searchParams.get("songId")?.slice(0, 60) || null;
  const duration = Math.min(600_000, Math.max(0, Number(url.searchParams.get("duration") ?? 0) | 0));
  const db = sql();
  const [prof] = await db<{ is_minor: boolean; guardian_status: string }[]>`
    SELECT is_minor, guardian_status FROM profiles WHERE user_id = ${user.id}`;
  if (prof?.is_minor && prof.guardian_status !== "granted") {
    return json({ error: "guardian_consent_required" }, 403);
  }
  const [{ count }] = await db<{ count: number }[]>`SELECT count(*)::int AS count FROM recordings WHERE user_id = ${user.id}`;
  if (count >= 50) return json({ error: "quota", message: "Tối đa 50 bản ghi. Hãy xóa bớt bản cũ." }, 409);
  const [{ totalBytes }] = await db<{ totalBytes: number }[]>`
    SELECT COALESCE(sum(size_bytes), 0)::int AS "totalBytes" FROM recordings WHERE user_id = ${user.id}`;
  if ((totalBytes ?? 0) + buf.length > QUOTA_BYTES) {
    return json({ error: "quota_bytes_exceeded", message: "Đã vượt dung lượng 20 MB. Hãy xóa bớt bản cũ.", usedBytes: totalBytes ?? 0, quotaBytes: QUOTA_BYTES }, 409);
  }
  const [row] = await db`
    INSERT INTO recordings (user_id, lesson_id, song_id, title, mime, duration_ms, size_bytes, data)
    VALUES (${user.id}, ${lessonId}, ${songId}, ${title}, ${mime}, ${duration}, ${buf.length}, ${buf})
    RETURNING id, created_at`;
  // Tối đa 5 bản ghi được cộng điểm mỗi ngày, kể cả khi xóa rồi ghi lại
  if (await takeRateLimit(user.id, "recording_xp", 5, 1440)) {
    await touchPractice(user.id, 20, 0);
  }
  const newBadges = await award(user.id, ["recorder"]);
  return json({ ok: true, id: row.id, newBadges });
}
