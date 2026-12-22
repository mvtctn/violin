"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { enqueueTake, listPendingTakes, removePendingTake, uploadTakeChunked, type PendingTake } from "@/lib/audio/upload-queue";
import { useLang } from "@/lib/i18n-client";

/** Bản thu không ghi được vào trình duyệt (hết chỗ, chế độ riêng tư): giữ trong bộ nhớ trang để còn tải về hoặc gửi lại. */
const inMemory = new Map<string, PendingTake>();

const ERRORS: Record<string, [string, string]> = {
  network_error: ["mất kết nối mạng", "no connection"],
  take_too_large: ["bản thu quá lớn", "the take is too large"],
  project_quota_exceeded: ["dự án đã hết dung lượng", "the project is out of space"],
  chunk_failed: ["đường truyền bị ngắt giữa chừng", "the upload was interrupted"],
  finish_failed: ["máy chủ chưa ghép được bản thu", "the server could not assemble the take"],
  take_too_long: ["bản thu quá dài", "the take is too long"],
  part_assigned_to_other: ["bè này đã giao cho người khác", "this part belongs to someone else"],
  user_quota_exceeded: ["bạn đã hết dung lượng bản thu", "you are out of storage"],
};

export function takeErrorText(error: string | undefined, en: boolean): string {
  const known = ERRORS[error ?? ""];
  return known ? known[en ? 1 : 0] : en ? `error ${error ?? "unknown"}` : `lỗi ${error ?? "không rõ"}`;
}

export function useTakeQueue(projectId: string, onUploaded: () => void) {
  const [items, setItems] = useState<PendingTake[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const sending = useRef(false);
  const done = useRef(onUploaded);
  useEffect(() => {
    done.current = onUploaded;
  });

  const refresh = useCallback(async () => {
    const kept = [...inMemory.values()].filter((x) => x.projectId === projectId);
    setItems([...kept, ...(await listPendingTakes(projectId))].sort((a, b) => b.createdAt - a.createdAt));
  }, [projectId]);

  const forget = useCallback(
    async (id: string) => {
      inMemory.delete(id);
      await removePendingTake(id);
      await refresh();
    },
    [refresh],
  );

  const send = useCallback(
    async (list: PendingTake[]) => {
      if (sending.current) return;
      sending.current = true;
      try {
        for (const item of list) {
          setBusy(item.id);
          const res = await uploadTakeChunked(item);
          if (res.ok) {
            await forget(item.id);
            done.current();
          } else setErrors((e) => ({ ...e, [item.id]: res.error ?? "" }));
        }
      } finally {
        sending.current = false;
        setBusy(null);
      }
    },
    [forget],
  );

  /** Giữ lại bản thu chưa tải lên được. Trả false khi trình duyệt không lưu được, chỉ còn trong trang này. */
  const keep = useCallback(
    async (item: Omit<PendingTake, "id" | "createdAt">, error?: string): Promise<boolean> => {
      const full: PendingTake = { ...item, id: crypto.randomUUID(), createdAt: Date.now() };
      const stored = await enqueueTake(full);
      if (!stored) inMemory.set(full.id, full);
      if (error) setErrors((e) => ({ ...e, [full.id]: error }));
      await refresh();
      return stored;
    },
    [refresh],
  );

  useEffect(() => {
    void refresh();
    const retry = async () => {
      if (navigator.onLine) await send(await listPendingTakes(projectId));
    };
    void retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [projectId, refresh, send]);

  const volatile = items.some((x) => inMemory.has(x.id));
  useEffect(() => {
    if (!volatile) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [volatile]);

  return { items, busy, errors, keep, send, forget };
}

export function TakeQueuePanel({ queue }: { queue: ReturnType<typeof useTakeQueue> }) {
  const en = useLang() === "en";
  const { items, busy, errors, send, forget } = queue;
  if (!items.length) return null;

  const download = (item: PendingTake) => {
    const url = URL.createObjectURL(item.blob);
    const a = document.createElement("a");
    a.href = url;
    const ext = item.mime.includes("mp4") ? "m4a" : item.mime.includes("ogg") ? "ogg" : "webm";
    a.download = `violit-take-${new Date(item.createdAt).toISOString().slice(0, 19).replaceAll(":", "-")}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const btn = "min-h-9 rounded-full border border-gold/40 px-3.5 text-xs font-semibold text-gold disabled:opacity-40";

  return (
    <div className="space-y-2 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-xs text-cream">
      <p className="font-semibold">{en ? `${items.length} take(s) not uploaded yet` : `${items.length} bản thu chưa tải lên được`}</p>
      {items.map((it) => (
        <div key={it.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-gold/20 pt-2">
          <div className="min-w-0">
            <span className="tabular-nums">
              {new Date(it.createdAt).toLocaleTimeString(en ? "en-GB" : "vi-VN", { hour: "2-digit", minute: "2-digit" })} · {(it.durationMs / 1000).toFixed(1)}s
            </span>
            {errors[it.id] && <span className="ml-2 text-rose">{takeErrorText(errors[it.id], en)}</span>}
            {inMemory.has(it.id) && (
              <div className="text-rose">
                {en ? "Only kept while this page is open. Download it before leaving." : "Chỉ còn trong trang này. Hãy tải về máy trước khi rời đi."}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} disabled={busy !== null} onClick={() => void send([it])}>
              {busy === it.id ? (en ? "Uploading…" : "Đang tải lên…") : en ? "Retry" : "Thử lại"}
            </button>
            <button type="button" className={btn} onClick={() => download(it)}>
              {en ? "Download" : "Tải về máy"}
            </button>
            <button
              type="button"
              className={btn}
              disabled={busy === it.id}
              onClick={() => {
                if (confirm(en ? "Delete this take for good?" : "Xóa hẳn bản thu này?")) void forget(it.id);
              }}
            >
              {en ? "Delete" : "Xóa"}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
