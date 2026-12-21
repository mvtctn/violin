import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { award, touchPractice } from "@/lib/progress";

export const dynamic = "force-dynamic";
const MAX = 4_000_000;
const MIMES = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"];

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const rows = await sql()`
    SELECT id, lesson_id, title, mime, duration_ms, size_bytes, created_at FROM recordings
    WHERE user_id = ${user.id} ORDER BY created_at DESC LIMIT 50`;
  return json({ items: rows });
}

/** Tải bản ghi âm lên (body là nhị phân audio). Metadata trong query string. */
export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!MIMES.includes(mime)) return json({ error: "unsupported_media_type" }, 415);
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX) return json({ error: "too_large" }, 413);
  const buf = Buffer.from(await req.arrayBuffer());
  if (!buf.length || buf.length > MAX) return json({ error: "too_large" }, 413);
  const url = new URL(req.url);
  const title = (url.searchParams.get("title") ?? "Bản ghi").slice(0, 80);
  const lessonId = url.searchParams.get("lessonId")?.slice(0, 40) || null;
  const duration = Math.min(600_000, Math.max(0, Number(url.searchParams.get("duration") ?? 0) | 0));
  const db = sql();
  const [prof] = await db<{ is_minor: boolean; guardian_status: string }[]>`
    SELECT is_minor, guardian_status FROM profiles WHERE user_id = ${user.id}`;
  if (prof?.is_minor && prof.guardian_status !== "granted") {
    return json({ error: "guardian_consent_required" }, 403);
  }
  const [{ count }] = await db<{ count: number }[]>`SELECT count(*)::int AS count FROM recordings WHERE user_id = ${user.id}`;
  if (count >= 50) return json({ error: "quota", message: "Tối đa 50 bản ghi. Hãy xóa bớt bản cũ." }, 409);
  const [row] = await db`
    INSERT INTO recordings (user_id, lesson_id, title, mime, duration_ms, size_bytes, data)
    VALUES (${user.id}, ${lessonId}, ${title}, ${mime}, ${duration}, ${buf.length}, ${buf})
    RETURNING id, created_at`;
  await touchPractice(user.id, 20, 0);
  const newBadges = await award(user.id, ["recorder"]);
  return json({ ok: true, id: row.id, newBadges });
}
