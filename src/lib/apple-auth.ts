import "server-only";
import { createHash } from "node:crypto";
import { createRemoteJWKSet, EncryptJWT, importPKCS8, jwtDecrypt, jwtVerify, SignJWT, type JWTPayload } from "jose";
import { getAppSecret } from "./app-secrets";

/** Đăng nhập bằng Apple qua web. Ứng dụng điện thoại cũng đi đường này vì nó mở trang đăng nhập trong trình duyệt. */
const APPLE = "https://appleid.apple.com";
const TIMEOUT = 8000;
const FLOW_SECONDS = 600;

export type AppleConfig = { clientId: string; teamId: string; keyId: string; privateKey: string };
export type AppleUser = { sub: string; email: string | null; /** Email thật đã được Apple xác minh, không phải địa chỉ ẩn. */ realEmail: boolean };
export type AppleFlow = { state: string; nonce: string; next: string | null };

/** Khóa .p8 dán vào ô một dòng thì mất xuống dòng: dựng lại đúng khuôn. */
export function normalizeP8(raw: string): string {
  const body = raw.replace(/-----[A-Z ]+-----/g, "").replace(/\\n|\s+/g, "");
  return `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g)?.join("\n") ?? ""}\n-----END PRIVATE KEY-----`;
}

/** Thiếu một trong bốn giá trị thì coi như chưa bật, nút Apple không hiện. */
export async function getAppleConfig(): Promise<AppleConfig | null> {
  const [clientId, teamId, keyId, p8] = await Promise.all([getAppSecret("APPLE_CLIENT_ID"), getAppSecret("APPLE_TEAM_ID"), getAppSecret("APPLE_KEY_ID"), getAppSecret("APPLE_PRIVATE_KEY")]);
  return clientId && teamId && keyId && p8 ? { clientId, teamId, keyId, privateKey: normalizeP8(p8) } : null;
}

export function authorizeUrl(cfg: AppleConfig, redirectUri: string, flow: AppleFlow): string {
  // Xin tên và email thì Apple bắt buộc trả về bằng form_post
  const q = new URLSearchParams({ client_id: cfg.clientId, redirect_uri: redirectUri, response_type: "code", response_mode: "form_post", scope: "name email", state: flow.state, nonce: flow.nonce });
  return `${APPLE}/auth/authorize?${q}`;
}

async function clientSecret(cfg: AppleConfig): Promise<string> {
  return new SignJWT()
    .setProtectedHeader({ alg: "ES256", kid: cfg.keyId })
    .setIssuer(cfg.teamId)
    .setSubject(cfg.clientId)
    .setAudience(APPLE)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(await importPKCS8(cfg.privateKey, "ES256"));
}

const g = globalThis as unknown as { __violinAppleKeys?: ReturnType<typeof createRemoteJWKSet> };
const appleKeys = () => (g.__violinAppleKeys ??= createRemoteJWKSet(new URL(`${APPLE}/auth/keys`), { timeoutDuration: TIMEOUT }));
const yes = (v: unknown) => v === true || v === "true";

async function verifyIdToken(cfg: AppleConfig, idToken: string, nonce: string): Promise<AppleUser | null> {
  const { payload } = await jwtVerify(idToken, appleKeys(), { algorithms: ["RS256"], issuer: APPLE, audience: cfg.clientId, requiredClaims: ["sub", "exp", "iat"], clockTolerance: 30 });
  if (payload.nonce !== nonce || !payload.sub || payload.sub.length > 150) return null;
  const email = typeof payload.email === "string" && yes(payload.email_verified) ? payload.email.trim().toLowerCase() : null;
  return { sub: payload.sub, email, realEmail: !!email && !yes(payload.is_private_email) && !email.endsWith("@privaterelay.appleid.com") };
}

const post = async (path: string, cfg: AppleConfig, fields: Record<string, string>) =>
  fetch(`${APPLE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cfg.clientId, client_secret: await clientSecret(cfg), ...fields }).toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
  });

/** Đổi mã lấy danh tính đã được Apple ký. */
export async function exchangeCode(cfg: AppleConfig, code: string, redirectUri: string, nonce: string): Promise<{ user: AppleUser; refreshToken: string | null } | null> {
  const res = await post("/auth/token", cfg, { grant_type: "authorization_code", code, redirect_uri: redirectUri });
  const data = (await res.json().catch(() => null)) as { id_token?: unknown; refresh_token?: unknown; error?: unknown } | null;
  if (!res.ok || typeof data?.id_token !== "string") {
    console.error("[apple] đổi mã lỗi:", res.status, typeof data?.error === "string" ? data.error : "");
    return null;
  }
  const user = await verifyIdToken(cfg, data.id_token, nonce);
  return user && { user, refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : null };
}

/** Apple đòi hủy quyền khi người dùng xóa tài khoản. Trả về false nếu Apple chưa nhận. */
export async function revokeApple(sealed: string): Promise<boolean> {
  const [cfg, data] = await Promise.all([getAppleConfig(), open(sealed)]);
  if (!cfg || typeof data?.rt !== "string") return false;
  return (await post("/auth/revoke", cfg, { token: data.rt, token_type_hint: "refresh_token" })).ok;
}

function key() {
  const secret = process.env.VIBEAUTH_JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("Thiếu VIBEAUTH_JWT_SECRET");
  return createHash("sha256").update(`violit-apple:${secret}`).digest();
}
const seal = (data: JWTPayload, seconds?: number) => {
  const jwt = new EncryptJWT(data).setProtectedHeader({ alg: "dir", enc: "A256GCM" }).setIssuedAt();
  return (seconds ? jwt.setExpirationTime(`${seconds}s`) : jwt).encrypt(key());
};
const open = async (v: string) => (await jwtDecrypt(v, key(), { keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"] }).catch(() => null))?.payload ?? null;

export const sealRefresh = (refreshToken: string) => seal({ rt: refreshToken });

/** Cookie giữ một lần đăng nhập đang dở. Apple gửi kết quả bằng POST từ trang của họ nên cookie phải là SameSite=None. */
export const flowCookieName = () => (process.env.NODE_ENV === "production" ? "__Host-violin_apple" : "violin_apple");
export const flowCookieOptions = (maxAge = FLOW_SECONDS) => ({ httpOnly: true, secure: true, sameSite: "none" as const, path: "/", maxAge });
export const sealFlow = (flow: AppleFlow) => seal({ ...flow }, FLOW_SECONDS);
export async function openFlow(cookie: string | undefined, state: unknown): Promise<AppleFlow | null> {
  const d = cookie ? await open(cookie) : null;
  if (!d || !d.exp || typeof d.state !== "string" || typeof d.nonce !== "string" || d.state !== state) return null;
  return { state: d.state, nonce: d.nonce, next: typeof d.next === "string" ? d.next : null };
}

/** Apple chỉ gửi tên ở lần đăng nhập đầu tiên, trong ô `user` của biểu mẫu. */
export function appleName(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 2000) return null;
  try {
    const n = (JSON.parse(raw) as { name?: { firstName?: unknown; lastName?: unknown } }).name;
    return [n?.firstName, n?.lastName].filter((v): v is string => typeof v === "string").join(" ").trim() || null;
  } catch {
    return null;
  }
}
