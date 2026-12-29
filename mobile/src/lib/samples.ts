import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import { REAL } from "./real-samples";

/** Mẫu đàn đóng kèm ứng dụng, để hòa tấu chạy cả khi mất mạng. */
const FILES: Record<string, number> = {
  ...REAL,
  "/samples/fluidr3/harpsichord-mp3.js.gz": require("../../../public/samples/fluidr3/harpsichord-mp3.js.gz"),
  "/samples/ir/practice.m4a": require("../../../public/samples/ir/practice.m4a"),
  "/samples/ir/hall.m4a": require("../../../public/samples/ir/hall.m4a"),
  "/samples/ir/cathedral.m4a": require("../../../public/samples/ir/cathedral.m4a"),
  "/samples/woodblock/accent.m4a": require("../../../public/samples/woodblock/accent.m4a"),
  "/samples/woodblock/normal.m4a": require("../../../public/samples/woodblock/normal.m4a"),
};
const manifest = require("../../../public/samples/manifest.json");

export async function readSample(path: string): Promise<Uint8Array | null> {
  // Bỏ mã phiên bản sau dấu ?. Web chọn định dạng theo trình duyệt, ứng dụng chỉ đóng kèm bản m4a
  const key = path.replace(/\?.*$/, "").replace(/\.webm$/, ".m4a");
  if (key === "/samples/manifest.json") return new TextEncoder().encode(JSON.stringify(manifest));
  const mod = FILES[key];
  if (!mod) return null;
  const a = await Asset.fromModule(mod).downloadAsync();
  return a.localUri ? new File(a.localUri).bytes() : null;
}
