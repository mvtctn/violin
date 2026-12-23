/**
 * Mã xác minh Google Search Console từ biến môi trường.
 * Nhận mã trần hoặc nguyên thẻ meta Google đưa; nhiều chủ sở hữu thì cách nhau bằng dấu phẩy.
 */
export function googleVerificationFrom(raw: string | undefined): string[] {
  const codes = (raw ?? "").split(",").map((part) => (/content\s*=\s*["']?([^"'\s>]+)/i.exec(part)?.[1] ?? part).trim());
  return [...new Set(codes.filter((c) => /^[\w-]{20,100}$/.test(c)))];
}
