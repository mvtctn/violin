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
