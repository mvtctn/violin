import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin, sessionCookieName, sessionCookieOptions, verifyToken } from "@/lib/auth";
import { ensureProfile } from "@/lib/progress";

export const dynamic = "force-dynamic";
const body = z.object({ token: z.string().min(1).max(4096) });

/** Đổi JWT VibeAuth thành cookie phiên httpOnly của app. */
export async function POST(req: Request) {
  if (!isSameOrigin(req.headers)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const user = await verifyToken(parsed.data.token);
  if (!user) return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  try {
    await ensureProfile(user.id, user.email, user.name);
  } catch (e) {
    console.error("[auth] tạo profile lỗi:", e instanceof Error ? e.message : e);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookieName(), parsed.data.token, sessionCookieOptions(user.expiresAt));
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req.headers)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookieName(), "", { ...sessionCookieOptions(0), maxAge: 0 });
  return res;
}
