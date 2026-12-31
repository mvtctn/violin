import { randomBytes } from "node:crypto";
import { maskBadWords } from "./bad-words";

/** Bộ ký tự mã mời 6 ký tự dễ đọc (loại bỏ 0/O, 1/I). */
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function makeInviteCode(len = 6): string {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function cleanText(input: string, maxLen: number): string {
  return input
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim()
    .slice(0, maxLen);
}

/** Chữ mà người khác sẽ đọc: làm sạch rồi che từ tục. */
export const cleanPublic = (input: string, maxLen: number) => maskBadWords(cleanText(input, maxLen));

export function sanitizeHandle(input: string): string | null {
  const cleaned = input.toLowerCase().trim().replace(/[^a-z0-9_-]/g, "");
  if (cleaned.length < 3 || cleaned.length > 32) return null;
  return cleaned;
}

export const COVER_COLORS = [
  "#2A1B37", // Plum
  "#1F2F30", // Deep Teal
  "#381D2B", // Velvet Wine
  "#2F2516", // Deep Bronze
  "#1E2438", // Indigo Night
  "#2B2030", // Dusk Mauve
] as const;

export function isValidAvatarData(s: string | null | undefined): boolean {
  if (!s) return true;
  if (Buffer.byteLength(s, "utf8") > 61440) return false;
  return /^data:image\/(webp|png|jpeg|svg\+xml);/i.test(s);
}
