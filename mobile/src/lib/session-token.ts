import { dropSecret, readSecret, writeSecret } from "./vault";

/** Mã phiên đăng nhập, cất trong kho khóa của hệ điều hành. */
const KEY = "violit_session";
let token: string | null = readSecret(KEY);
const listeners = new Set<() => void>();

export const getToken = () => token;
export function setToken(next: string | null) {
  token = next;
  if (next) writeSecret(KEY, next);
  else void dropSecret(KEY);
  listeners.forEach((f) => f());
}
export const sessionExpired = () => setToken(null);
export function onToken(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
