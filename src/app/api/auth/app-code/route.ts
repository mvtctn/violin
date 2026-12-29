import { cookies } from "next/headers";
import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { isChallenge, sealAppCode } from "@/lib/app-code";
import { bearerToken, sessionCookieName } from "@/lib/auth";

const body = z.object({ challenge: z.string().refine(isChallenge) });

/** Trang web đã đăng nhập phát mã cho ứng dụng điện thoại, sau khi người dùng bấm đồng ý. */
export async function POST(req: Request) {
  if (bearerToken(req.headers)) return json({ error: "forbidden" }, 403);
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const token = (await cookies()).get(sessionCookieName())!.value;
  return json({ code: await sealAppCode(token, parsed.data.challenge) });
}
