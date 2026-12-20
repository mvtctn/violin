import { randomBytes } from "node:crypto";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { levelById } from "@/content/curriculum";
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
  const holderName = (prof?.display_name || user.name || `Violinist #${user.id.slice(0, 4)}`).replace(/[^\x20-\x7E]/g, "");

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([842, 595]); // A4 landscape
  const fontSerif = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const fontSans = await pdf.embedFont(StandardFonts.Helvetica);

  page.drawRectangle({ x: 0, y: 0, width: 842, height: 595, color: rgb(0.06, 0.04, 0.09) });
  page.drawRectangle({ x: 28, y: 28, width: 786, height: 539, borderColor: rgb(0.89, 0.71, 0.36), borderWidth: 3 });

  page.drawText("VIOLIT CERTIFICATE OF COMPLETION", { x: 205, y: 480, size: 22, font: fontSerif, color: rgb(0.89, 0.71, 0.36) });
  page.drawText("This certifies that", { x: 355, y: 425, size: 14, font: fontSans, color: rgb(0.8, 0.76, 0.72) });
  page.drawText(holderName || "Violinist", { x: 240, y: 365, size: 34, font: fontSerif, color: rgb(0.98, 0.96, 0.92) });
  page.drawText(`Has successfully completed Level ${level.order} (${level.id.toUpperCase()})`, { x: 250, y: 310, size: 16, font: fontSans, color: rgb(0.89, 0.71, 0.36) });
  page.drawText(`Issued: ${issuedDate}   |   Verify code: ${code}`, { x: 265, y: 265, size: 12, font: fontSans, color: rgb(0.75, 0.72, 0.68) });

  const qrPng = await QRCode.toBuffer(`${SITE_URL}/verify/${code}`, { width: 120, margin: 1 });
  const qrImg = await pdf.embedPng(qrPng);
  page.drawImage(qrImg, { x: 361, y: 110, width: 120, height: 120 });

  const bytes = await pdf.save();
  return new Response(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="violit-certificate-${levelId}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
