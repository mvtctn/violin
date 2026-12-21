import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { cleanText } from "@/lib/invite";

export const dynamic = "force-dynamic";

const submitSchema = z.object({
  evidenceText: z.string().trim().min(20).max(1000),
  evidenceUrl: z.string().trim().url().max(300).optional().or(z.literal("")),
  files: z
    .array(
      z.object({
        name: z.string().max(120),
        mime: z.enum(["image/png", "image/jpeg", "image/webp", "application/pdf"]),
        dataUrl: z.string().max(3_000_000), // ≤ 2 MB binary ≈ 2.7 MB base64
      }),
    )
    .max(2)
    .optional(),
});

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const db = sql();
  const [tp] = await db<{ verified: boolean }[]>`SELECT verified FROM teacher_profiles WHERE user_id = ${user.id}`;
  const requests = await db`
    SELECT id, status, submitted_at::text, reviewed_at::text, note_to_teacher, evidence_text, evidence_url, files_meta
    FROM teacher_verifications
    WHERE user_id = ${user.id}
    ORDER BY submitted_at DESC LIMIT 5`;
  return json({ verified: !!tp?.verified, requests });
}

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const db = sql();

  const [prof] = await db<{ role: string }[]>`SELECT role FROM profiles WHERE user_id = ${user.id}`;
  if (prof?.role !== "teacher") return json({ error: "forbidden" }, 403);

  // Cooldown 7 ngày giữa hai lần gửi
  const [recent] = await db<{ submitted_at: string }[]>`
    SELECT submitted_at::text FROM teacher_verifications
    WHERE user_id = ${user.id} AND submitted_at >= now() - interval '7 days'
    ORDER BY submitted_at DESC LIMIT 1`;
  if (recent) return json({ error: "cooldown_7d" }, 429);

  const parsed = submitSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const files = parsed.data.files ?? [];
  const meta = files.map((f) => ({ name: cleanText(f.name, 120), mime: f.mime, size: Math.round((f.dataUrl.length * 3) / 4) }));
  const data = files.map((f) => ({ name: cleanText(f.name, 120), mime: f.mime, dataUrl: f.dataUrl }));

  const [row] = await db<{ id: string }[]>`
    INSERT INTO teacher_verifications (user_id, evidence_text, evidence_url, files_meta, files_data)
    VALUES (
      ${user.id},
      ${cleanText(parsed.data.evidenceText, 1000)},
      ${parsed.data.evidenceUrl ? parsed.data.evidenceUrl : null},
      ${JSON.stringify(meta)}::jsonb,
      ${JSON.stringify(data)}::jsonb
    )
    RETURNING id`;

  return json({ ok: true, id: row.id });
}
