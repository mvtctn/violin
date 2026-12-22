import { NextResponse } from "next/server";
import { getLang } from "@/i18n/server";
import { getSongsFromDb } from "@/lib/songs-db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const langParam = url.searchParams.get("lang");
  const lang = langParam === "en" || langParam === "vi" ? langParam : await getLang();
  const songs = await getSongsFromDb(lang);
  return NextResponse.json(
    { items: songs, total: songs.length },
    { status: 200, headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } },
  );
}
