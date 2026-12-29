"use client";
/** Tải bản thu lên theo từng khúc. Bản chưa gửi được nằm trong take-store. */

import type { PendingTake } from "./take-store";

export { enqueueTake, listPendingTakes, removePendingTake, type PendingTake } from "./take-store";

const CHUNK_SIZE = 1024 * 1024; // 1 MB chunks

export async function uploadTakeChunked(
  item: Omit<PendingTake, "id" | "createdAt">,
  onProgress?: (pct: number) => void,
): Promise<{ ok: boolean; takeId?: string; tempoMismatch?: boolean; error?: string }> {
  try {
    const initRes = await fetch(`/api/remote-ensemble/${item.projectId}/takes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "init",
        partId: item.partId,
        mime: item.mime,
        durationMs: item.durationMs,
        sizeBytes: item.blob.size,
        tempoBpm: item.tempoBpm,
        countInMs: item.countInMs ?? 0,
        latencyMs: Math.max(-500, Math.min(1000, Math.round(item.latencyMs))),
        peaks: item.peaks,
        note: item.note,
      }),
    });
    const initJson = await initRes.json().catch(() => ({}));
    if (!initRes.ok || !initJson.takeId) {
      return { ok: false, error: initJson.error ?? "init_failed" };
    }

    const takeId: string = initJson.takeId;
    const totalChunks = Math.max(1, Math.ceil(item.blob.size / CHUNK_SIZE));
    for (let i = 0; i < totalChunks; i++) {
      const slice = item.blob.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      const cRes = await fetch(`/api/remote-ensemble/${item.projectId}/takes?takeId=${takeId}&chunkIndex=${i}`, {
        method: "POST",
        headers: { "Content-Type": item.mime || "audio/webm" },
        body: slice,
      });
      if (!cRes.ok) return { ok: false, error: "chunk_failed" };
      onProgress?.(Math.round(((i + 1) / totalChunks) * 95));
    }

    const finRes = await fetch(`/api/remote-ensemble/${item.projectId}/takes`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "finish", takeId, countInMs: item.countInMs ?? 0 }),
    });
    const finJson = (await finRes.json().catch(() => ({}))) as { tempoMismatch?: boolean };
    if (!finRes.ok) return { ok: false, error: "finish_failed" };
    onProgress?.(100);
    return { ok: true, takeId, tempoMismatch: finJson.tempoMismatch };
  } catch {
    return { ok: false, error: "network_error" };
  }
}

const LATENCY_STORE = "violit_device_latency_ms";
const DEFAULT_LATENCY_MS = 40;

/** Độ trễ thiết bị đã đo ở tab Thu bè (nghe tiếng gõ → chạm), dùng chung cho mọi cách thu. */
export function savedLatencyMs(): number {
  try {
    const raw = localStorage.getItem(LATENCY_STORE);
    const v = Number(raw);
    return raw !== null && Number.isFinite(v) && v >= 0 && v <= 500 ? v : DEFAULT_LATENCY_MS;
  } catch {
    return DEFAULT_LATENCY_MS;
  }
}

export function saveLatencyMs(ms: number) {
  try {
    localStorage.setItem(LATENCY_STORE, String(ms));
  } catch {
    /* trình duyệt chặn lưu trữ */
  }
}
