/** Phân tích header `Range`. null = trả cả tệp, "invalid" = ngoài phạm vi (416). */
export function parseRange(h: string | null, total: number): { start: number; end: number } | null | "invalid" {
  const m = /^bytes=(\d*)-(\d*)$/.exec(h?.trim() ?? "");
  if (!m || (!m[1] && !m[2])) return null; // không có hoặc nhiều khoảng: bỏ qua như chuẩn cho phép
  if (!total) return "invalid";
  const start = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
  return start > end || start >= total ? "invalid" : { start, end };
}

/** Trả âm thanh kèm `Range` và `Content-Length`: Safari trên iPhone cần để phát và tua. */
export function audioResponse(req: Request, data: Uint8Array, mime: string | null, headers: Record<string, string>): Response {
  const total = data.length;
  const range = parseRange(req.headers.get("range"), total);
  if (range === "invalid") return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
  const body = range ? data.subarray(range.start, range.end + 1) : data;
  return new Response(new Uint8Array(body), {
    status: range ? 206 : 200,
    headers: {
      "Content-Type": mime || "audio/webm",
      "Content-Length": String(body.length),
      "Accept-Ranges": "bytes",
      ...(range ? { "Content-Range": `bytes ${range.start}-${range.end}/${total}` } : {}),
      ...headers,
    },
  });
}

/** Đoán loại âm thanh từ các byte đầu; trả null nếu không phải âm thanh được hỗ trợ. */
export function sniffAudio(b: Uint8Array): "audio/wav" | "audio/mpeg" | "audio/webm" | "audio/mp4" | "audio/ogg" | null {
  const s = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (s(0, 4) === "RIFF" && s(8, 4) === "WAVE") return "audio/wav";
  if (s(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "audio/webm";
  if (s(4, 4) === "ftyp") return "audio/mp4";
  if (s(0, 4) === "OggS") return "audio/ogg";
  return null;
}
