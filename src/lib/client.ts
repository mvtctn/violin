"use client";
/** Gọi API JSON; nếu server trả huy hiệu mới thì phát sự kiện để hiện thông báo chúc mừng. */
export async function api<T = Record<string, unknown>>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as T & { newBadges?: string[]; error?: string };
  if (!res.ok) throw Object.assign(new Error(data.error ?? "request_failed"), { status: res.status });
  if (data.newBadges?.length) window.dispatchEvent(new CustomEvent("violin:badges", { detail: data.newBadges }));
  return data;
}
