import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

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

export async function POST() {
  return json({ error: "deprecated_use_teach_apply" }, 410);
}
