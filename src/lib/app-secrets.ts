import "server-only";
import { BoundedTtlCache, cached } from "./cache";
import { getSecret } from "./secrets-db";

const g = globalThis as unknown as { __violinAppSecrets?: BoundedTtlCache<{ value: string | null }> };
const cache = () => (g.__violinAppSecrets ??= new BoundedTtlCache<{ value: string | null }>(20, 60_000));

export function invalidateAppSecrets() {
  cache().clear();
}

async function fromVault(name: string): Promise<string | null> {
  try {
    return (await cached(cache(), `secret:${name}`, async () => ({ value: (await getSecret(name)).value?.trim() || null }))).value;
  } catch {
    return null; // mất kết nối kho: dùng biến môi trường
  }
}

/** Khóa nhập ở trang quản trị được ưu tiên, sau đó mới tới biến môi trường. */
export async function getAppSecret(name: "ANTHROPIC_API_KEY" | "APPLE_CLIENT_ID" | "APPLE_TEAM_ID" | "APPLE_KEY_ID" | "APPLE_PRIVATE_KEY"): Promise<string | null> {
  return (await fromVault(name)) ?? (process.env[name] || null);
}

export type Vapid = { publicKey: string; privateKey: string; subject: string };

/** Hai khóa VAPID phải cùng một cặp, nên không bao giờ ghép khóa từ hai nguồn. */
export async function getVapid(): Promise<Vapid | null> {
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@violin.vigebit.app";
  const [pub, priv] = await Promise.all([fromVault("VAPID_PUBLIC_KEY"), fromVault("VAPID_PRIVATE_KEY")]);
  if (pub && priv) return { publicKey: pub, privateKey: priv, subject };
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;
  return VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY ? { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY, subject } : null;
}
