"use client";
/** Cầu nối tới window.VibeAuth (script auth.js của Vigebit). */
type VibeUser = { id: string; email?: string | null } | null;
type VibeAuthApi = {
  signInWithGoogle(): Promise<unknown>;
  sendOtp(email: string): Promise<unknown>;
  verifyOtp(email: string, code: string): Promise<unknown>;
  getUser(): Promise<VibeUser>;
  signOut(): Promise<unknown>;
  getAccessToken?: () => Promise<string | null> | string | null;
  getToken?: () => Promise<string | null> | string | null;
  getSession?: () => Promise<{ access_token?: string; token?: string } | null>;
};
declare global {
  interface Window {
    VibeAuth?: VibeAuthApi;
  }
}

export const VIBEAUTH_SCRIPT_PROPS = {
  src: "https://api.vigebit.com/__vibegit/auth.js",
  "data-owner": process.env.NEXT_PUBLIC_VIBEAUTH_OWNER || "mvtctn",
  "data-app": process.env.NEXT_PUBLIC_VIBEAUTH_APP || "violin",
} as const;

export function vibeAuth(): VibeAuthApi {
  if (typeof window === "undefined" || !window.VibeAuth) throw new Error("Chưa tải được VibeAuth.");
  return window.VibeAuth;
}

const asToken = (v: unknown) => (typeof v === "string" && v.split(".").length === 3 ? v : null);

export async function getAccessToken(): Promise<string | null> {
  const a = vibeAuth();
  if (a.getAccessToken) return asToken(await a.getAccessToken());
  if (a.getToken) return asToken(await a.getToken());
  if (a.getSession) {
    const s = await a.getSession();
    return asToken(s?.access_token ?? s?.token);
  }
  return null;
}

export async function establishServerSession(): Promise<"ok" | "created" | "signups_closed" | "failed"> {
  const token = await getAccessToken();
  if (!token) return "failed";
  const res = await fetch("/api/auth/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
  if (res.ok) {
    const data = (await res.json().catch(() => null)) as { created?: boolean } | null;
    return data?.created ? "created" : "ok";
  }
  const err = (await res.json().catch(() => null)) as { error?: string } | null;
  return err?.error === "signups_closed" ? "signups_closed" : "failed";
}

export async function waitForVibeAuth(timeoutMs = 5000) {
  const start = Date.now();
  while (!window.VibeAuth && Date.now() - start < timeoutMs) await new Promise((r) => setTimeout(r, 100));
  return window.VibeAuth ?? null;
}

export async function signOutEverywhere() {
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => null);
  const api = await waitForVibeAuth(2000);
  try {
    await api?.signOut();
  } catch {
    /* bỏ qua */
  }
}
