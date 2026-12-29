"use client";
/** Bản thu chưa gửi được, cất trong IndexedDB cho tới khi có mạng. */

const DB_NAME = "violit_take_queue_v1";
const STORE = "pending_takes";

export type PendingTake = {
  id: string;
  projectId: string;
  partId: string;
  mime: string;
  durationMs: number;
  tempoBpm: number;
  countInMs?: number;
  latencyMs: number;
  peaks: number[];
  note: string;
  blob: Blob;
  createdAt: number;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Trả false khi trình duyệt không lưu được (hết chỗ, chế độ riêng tư): nơi gọi phải tự giữ bản thu. */
export async function enqueueTake(item: PendingTake): Promise<boolean> {
  try {
    const db = await openDb();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(item);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error); // hết dung lượng thường báo ở đây, không phải onerror
    });
    return true;
  } catch {
    return false;
  }
}

export async function listPendingTakes(projectId: string): Promise<PendingTake[]> {
  try {
    const db = await openDb();
    return await new Promise<PendingTake[]>((res) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => res(((req.result ?? []) as PendingTake[]).filter((x) => x.projectId === projectId));
      req.onerror = () => res([]);
    });
  } catch {
    return [];
  }
}

export async function removePendingTake(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((res) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => res();
      tx.onerror = () => res();
    });
  } catch {
    /* ignore */
  }
}
