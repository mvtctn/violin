import * as DocumentPicker from "expo-document-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { useState } from "react";
import { Image } from "react-native";
import { SvgXml } from "react-native-svg";
import { useT } from "@/lib/i18n-client";
import { PRESET_AVATARS, presetAvatarDataUrl } from "@/lib/avatars";

/** Ảnh đại diện: PNG/JPEG/WebP hiện bằng Image, ảnh mẫu là SVG. */
export function AvatarImage({ value }: { value: string }) {
  if (!value.startsWith("data:image/svg")) return <Image source={{ uri: value }} style={{ width: "100%", height: "100%" }} />;
  const [head, body] = [value.slice(0, value.indexOf(",")), value.slice(value.indexOf(",") + 1)];
  return <SvgXml xml={head.includes("base64") ? new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0))) : decodeURIComponent(body)} width="100%" height="100%" />;
}

/** Chọn ảnh trong máy, cắt vuông và nén còn 256 điểm ảnh, hoặc chọn ảnh mẫu. */
export function AvatarPicker({ value, displayName, onChange }: { value: string | null; displayName: string; onChange: (dataUrl: string | null) => void }) {
  const t = useT();
  const [err, setErr] = useState<string | null>(null);
  const pick = async () => {
    setErr(null);
    const r = await DocumentPicker.getDocumentAsync({ type: ["image/png", "image/jpeg", "image/webp"], copyToCacheDirectory: true });
    if (r.canceled) return;
    try {
      const { width, height } = await Image.getSize(r.assets[0].uri);
      const size = Math.min(width, height);
      for (const compress of [0.78, 0.55, 0.35]) {
        const img = await ImageManipulator.manipulate(r.assets[0].uri).crop({ originX: Math.floor((width - size) / 2), originY: Math.floor((height - size) / 2), width: size, height: size }).resize({ width: 256, height: 256 }).renderAsync();
        const out = await img.saveAsync({ base64: true, compress, format: SaveFormat.JPEG });
        const url = `data:image/jpeg;base64,${out.base64}`;
        if (url.length <= 60000) return onChange(url);
      }
      setErr(t("pf.avatarTooLarge"));
    } catch {
      setErr(t("pf.avatarInvalid"));
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#CFA55B]/60 bg-[#2A1B37]">
        {value ? <AvatarImage value={value} /> : <span className="font-display text-2xl font-bold text-[#CFA55B]">{(displayName || "V").slice(0, 1).toUpperCase()}</span>}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void pick()} className="min-h-11 rounded-full border border-[#CFA55B]/50 bg-[#CFA55B]/15 px-4 py-2.5 text-xs font-semibold text-[#EED9A4]">
            {t("pf.uploadAvatar")}
          </button>
          {value && (
            <button type="button" onClick={() => onChange(null)} className="min-h-11 rounded-full border border-white/15 px-4 py-2.5 text-xs text-muted">
              {t("pf.removeAvatar")}
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_AVATARS.map((p) => (
            <button key={p.id} type="button" onClick={() => onChange(presetAvatarDataUrl(p.id, displayName || "V"))} aria-label={p.label} className="h-10 w-10 rounded-full border border-white/25" style={{ backgroundColor: p.bg }} />
          ))}
        </div>
        {err && <p className="text-xs text-red-300">{err}</p>}
      </div>
    </div>
  );
}
