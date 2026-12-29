import { NextResponse } from "next/server";
import { getLang } from "@/i18n/server";
import { getSongListFromDb } from "@/lib/songs-db";

export const dynamic = "force-dynamic";

/** Danh sách bài không kèm nốt, cho ứng dụng điện thoại. Nốt từng bài lấy ở /api/songs/[id]. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("lang");
  const lang = q === "en" || q === "vi" ? q : await getLang();
  return NextResponse.json(await getSongListFromDb(lang), { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
}
