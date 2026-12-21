import { randomBytes } from "node:crypto";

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

/** Các avatar phẳng theo bảng màu BRAND.md (không gradient, không bóng đổ). */
export const PRESET_AVATARS = [
  { id: "bronze", bg: "#CFA55B", fg: "#171020", label: "Gold" },
  { id: "plum", bg: "#2A1B37", fg: "#F6EDDF", label: "Plum" },
  { id: "rose", bg: "#C55D8A", fg: "#171020", label: "Rose" },
  { id: "teal", bg: "#5FB3A1", fg: "#171020", label: "Teal" },
  { id: "night", bg: "#171020", fg: "#CFA55B", label: "Night" },
  { id: "cream", bg: "#F6EDDF", fg: "#171020", label: "Cream" },
] as const;

export function presetAvatarDataUrl(id: string, initial = "V"): string {
  const p = PRESET_AVATARS.find((a) => a.id === id) ?? PRESET_AVATARS[0];
  const ch = (initial.trim().slice(0, 1) || "V").toUpperCase().replace(/[^A-ZÀ-Ỹ0-9]/gi, "V");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" fill="${p.bg}"/><circle cx="64" cy="64" r="46" fill="none" stroke="${p.fg}" stroke-opacity="0.22" stroke-width="3"/><text x="64" y="81" text-anchor="middle" font-family="Georgia,serif" font-size="56" font-weight="700" fill="${p.fg}">${ch}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function isValidAvatarData(s: string | null | undefined): boolean {
  if (!s) return true;
  if (Buffer.byteLength(s, "utf8") > 61440) return false;
  return /^data:image\/(webp|png|jpeg|svg\+xml);/i.test(s);
}
