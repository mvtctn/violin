import { z } from "zod";
import { json } from "@/lib/api";
import { requireAdminApi } from "@/lib/admin-auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const s = await requireAdminApi(req, "teachers:review", { write: false });
  if (s instanceof Response) return s;

  const { fileId } = await params;
  if (!z.string().uuid().safeParse(fileId).success) return json({ error: "bad_request" }, 400);

  const [row] = await sql()<{ kind: string; mime: string; data: Buffer }[]>`
    SELECT kind, mime, data FROM teacher_application_files WHERE id = ${fileId}`;
  if (!row) return json({ error: "not_found" }, 404);

  const ext =
    row.mime === "application/pdf"
      ? "pdf"
      : row.mime === "image/png"
        ? "png"
        : row.mime === "image/webp"
          ? "webp"
          : "jpg";

  return new Response(new Uint8Array(row.data), {
    status: 200,
    headers: {
      "Content-Type": row.mime,
      "Content-Disposition": `inline; filename="evidence-${row.kind}.${ext}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
