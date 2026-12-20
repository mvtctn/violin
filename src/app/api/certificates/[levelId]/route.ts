import { randomBytes } from "node:crypto";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { levelById } from "@/content/curriculum";
import { LEVELS_EN } from "@/content/en";
import { buildCertificatePdf } from "@/lib/certificate-pdf";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ levelId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { levelId } = await params;
  const level = levelById(levelId);
  if (!level) return json({ error: "not_found" }, 404);

  const db = sql();
  const [passed] = await db<{ passed: boolean }[]>`
    SELECT passed FROM test_attempts WHERE user_id = ${user.id} AND level_id = ${levelId} AND passed = true LIMIT 1`;
  if (!passed) return json({ error: "not_earned" }, 403);

  const [existing] = await db<{ code: string; issued_at: string }[]>`
    SELECT code, to_char(issued_at, 'YYYY-MM-DD') AS issued_at FROM certificates WHERE user_id = ${user.id} AND level_id = ${levelId}`;
  let code = existing?.code;
  let issuedDate = existing?.issued_at;
  if (!code) {
    code = randomBytes(4).toString("hex").toUpperCase();
    const [row] = await db<{ code: string; issued_at: string }[]>`
      INSERT INTO certificates (code, user_id, level_id)
      VALUES (${code}, ${user.id}, ${levelId})
      ON CONFLICT (user_id, level_id) DO UPDATE SET level_id = EXCLUDED.level_id
      RETURNING code, to_char(issued_at, 'YYYY-MM-DD') AS issued_at`;
    code = row.code;
    issuedDate = row.issued_at;
  }

  const [prof] = await db<{ display_name: string }[]>`SELECT display_name FROM profiles WHERE user_id = ${user.id}`;
  const holderName = prof?.display_name?.trim() || user.name?.trim() || `Violinist #${user.id.slice(0, 4)}`;
  const levelEn = LEVELS_EN[level.id]?.title ?? `Level ${level.order}`;

  const bytes = await buildCertificatePdf({
    holderName,
    levelOrder: level.order,
    levelTitleVi: level.title,
    levelTitleEn: levelEn,
    issuedDate: issuedDate || new Date().toISOString().slice(0, 10),
    code,
    verifyUrl: `${SITE_URL}/verify/${code}`,
  });

  return new Response(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="violit-certificate-${levelId}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
