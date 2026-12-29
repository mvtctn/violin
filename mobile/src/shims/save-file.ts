import * as Sharing from "expo-sharing";
import { cacheFile, type MemBlob } from "./media";
/** Lưu tệp: mở bảng Chia sẻ của máy (lưu vào Tệp, Drive, gửi Zalo…). */
export async function saveFile(blob: Blob, name: string): Promise<void> {
  await Sharing.shareAsync(cacheFile(blob as unknown as MemBlob, name), { mimeType: blob.type || undefined, dialogTitle: name });
}
