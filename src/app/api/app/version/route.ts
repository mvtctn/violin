import { NextResponse } from "next/server";
import { ANDROID_APK, ANDROID_VERSION } from "@/lib/android-app";

/** Bản Android mới nhất, để ứng dụng tự báo khi có bản mới. */
export function GET() {
  return NextResponse.json({ android: { version: ANDROID_VERSION, url: ANDROID_APK } }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
