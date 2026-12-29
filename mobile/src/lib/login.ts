import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { SITE } from "../config";
import { setToken } from "./session-token";

const KEY = "violit_login";
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = () => b64url(Crypto.getRandomBytes(32));

/** Mở trang đăng nhập của Violit trong trình duyệt của máy. Mật khẩu và Google không đi qua ứng dụng. */
export async function startLogin(lang: string): Promise<"ok" | "cancel" | "failed"> {
  const verifier = random();
  const state = random();
  SecureStore.setItem(KEY, JSON.stringify({ verifier, state, at: Date.now() }));
  const challenge = b64url(new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new TextEncoder().encode(verifier))));
  const r = await WebBrowser.openAuthSessionAsync(`${SITE}/ung-dung/dang-nhap?challenge=${challenge}&state=${state}&lang=${lang}`, "violit://auth");
  if (r.type !== "success") return "cancel";
  const q = new URLSearchParams(r.url.split("?")[1] ?? "");
  return (await finishLogin(q.get("code"), q.get("state"))) ? "ok" : "failed";
}

let finishing: Promise<boolean> | null = null;
/** Đổi mã lấy phiên. Có thể được gọi hai lần cho cùng một lần đăng nhập (trình duyệt trả về và liên kết violit://). */
export function finishLogin(code: string | null, state: string | null): Promise<boolean> {
  return (finishing ??= exchange(code, state).finally(() => setTimeout(() => (finishing = null), 3000)));
}
async function exchange(code: string | null, state: string | null) {
  const p = JSON.parse(SecureStore.getItem(KEY) ?? "null") as { verifier: string; state: string; at: number } | null;
  if (!code || !p || p.state !== state || Date.now() - p.at > 30 * 60_000) return false;
  await SecureStore.deleteItemAsync(KEY);
  const r = await fetch("/api/auth/app-token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, verifier: p.verifier }) }).catch(() => null);
  const token = r?.ok ? ((await r.json()) as { token: string }).token : null;
  if (token) setToken(token);
  return !!token;
}
