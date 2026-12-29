import { Directory, File, Paths } from "expo-file-system";
import type { PendingTake } from "@/lib/audio/take-store";
import { MemBlob } from "./media";

/** Bản thu chưa gửi được, cất thành tệp trong ứng dụng cho tới khi có mạng. */
const dir = new Directory(Paths.document, "takes");
const files = (id: string) => ({ info: new File(dir, `${id}.json`), audio: new File(dir, `${id}.m4a`) });

export async function enqueueTake(item: PendingTake): Promise<boolean> {
  try {
    if (!dir.exists) dir.create({ intermediates: true });
    const { info, audio } = files(item.id);
    const { blob, ...rest } = item;
    audio.write((blob as unknown as MemBlob).data);
    info.write(JSON.stringify(rest));
    return true;
  } catch {
    return false;
  }
}
export async function listPendingTakes(projectId: string): Promise<PendingTake[]> {
  if (!dir.exists) return [];
  const out: PendingTake[] = [];
  for (const f of dir.list()) {
    if (!(f instanceof File) || !f.name.endsWith(".json")) continue;
    try {
      const rest = JSON.parse(await f.text()) as Omit<PendingTake, "blob">;
      if (rest.projectId === projectId) out.push({ ...rest, blob: new MemBlob([await files(rest.id).audio.bytes()], { type: rest.mime }) as unknown as Blob });
    } catch {
      /* tệp hỏng: bỏ qua */
    }
  }
  return out;
}
export async function removePendingTake(id: string) {
  for (const f of Object.values(files(id))) if (f.exists) f.delete();
}
