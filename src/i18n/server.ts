import "server-only";
import { cookies, headers } from "next/headers";
import { makeT, type Lang } from "./dict";

export const LANG_COOKIE = "lang";

/** Ngôn ngữ hiện tại: `?lang=` (qua proxy, header x-lang) → cookie `lang` → mặc định tiếng Việt. */
export async function getLang(): Promise<Lang> {
  const h = (await headers()).get("x-lang");
  if (h === "en" || h === "vi") return h;
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  if (c === "en" || c === "vi") return c;
  return "vi";
}

/** Ngôn ngữ ghi trên địa chỉ trang (`?lang=`), không tính cookie. Dùng cho canonical. */
export async function urlLang(): Promise<Lang> {
  return (await headers()).get("x-lang") === "en" ? "en" : "vi";
}

export async function getT() {
  const lang = await getLang();
  return { lang, t: makeT(lang) };
}
