import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { isFeatureEnabled } from "@/lib/flags";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await getCurrentUser().catch(() => null);
  const [row] = await sql()<{ data: Buffer; mime: string; is_public: boolean; owner_id: string }[]>`
    SELECT r.data, r.mime, rc.is_public, rc.user_id AS owner_id
    FROM recitals rc
    JOIN recordings r ON r.id = rc.recording_id
    WHERE upper(rc.share_code) = ${code.toUpperCase()}`;

  if (!row) return new Response("Not found", { status: 404 });
  const isPublic = row.is_public && (await isFeatureEnabled("virtual_recitals"));
  if (!isPublic && row.owner_id !== user?.id) return new Response("Forbidden", { status: 403 });

  return new Response(new Uint8Array(row.data), {
    status: 200,
    headers: {
      "Content-Type": row.mime || "audio/webm",
      // Ngắn, để gỡ công khai có hiệu lực nhanh cả với bản đã lưu ở máy trung gian
      "Cache-Control": isPublic ? "public, max-age=60" : "private, no-store",
    },
  });
}
