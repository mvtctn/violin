/**
 * Đường dẫn quay lại sau khi đăng nhập (`?next=`). Chỉ nhận đường dẫn trong site,
 * để không ai dùng trang đăng nhập chuyển người học sang trang khác.
 */
export function safeNext(raw: string | string[] | null | undefined): string | null {
  if (typeof raw !== "string" || raw.length > 300) return null;
  // Trình duyệt bỏ tab/xuống dòng và coi "\" như "/", nên "/\t/evil.com" cũng ra ngoài site
  if (!/^\/(?!\/)[^\\\u0000-\u0020]*$/.test(raw)) return null;
  if (/^\/(login|api)(?=[/?#]|$)/.test(raw)) return null;
  return raw;
}
