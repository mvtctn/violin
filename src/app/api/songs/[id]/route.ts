import { NextResponse } from "next/server";
import { getLang } from "@/i18n/server";
import { getSongByIdFromDb } from "@/lib/songs-db";

export const dynamic = "force-dynamic";

/** Một bài kèm toàn bộ ô nhịp. Các trang có danh sách bài chỉ tải phần này khi người dùng chọn bài. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const langParam = new URL(req.url).searchParams.get("lang");
  const lang = langParam === "en" || langParam === "vi" ? langParam : await getLang();
  const song = await getSongByIdFromDb(id, lang);
  if (!song) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(song, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
}
