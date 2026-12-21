/**
 * Reads a Request body stream up to `maxBytes` without buffering unbounded payloads into RAM.
 * Returns null if the body exceeds `maxBytes`.
 */
export async function readBodyLimited(req: Request, maxBytes: number): Promise<Buffer | null> {
  const cl = Number(req.headers.get("content-length") ?? "0");
  if (cl > maxBytes) return null;
  if (!req.body) return Buffer.alloc(0);

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)), total);
}
