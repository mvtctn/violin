/** Phần thuần tính toán của Google Analytics: mã đo và địa chỉ trang đã bỏ thông tin riêng. */

export function gaIdFrom(raw: string | undefined): string | null {
  const id = raw?.trim().toUpperCase();
  return id && /^G-[A-Z0-9]{4,20}$/.test(id) ? id : null;
}

/** Trang không đo: liên kết riêng của phụ huynh và khu quản trị. */
const UNTRACKED = /^\/(consent|guardian|admin)(\/|$)/;
/** Địa chỉ chứa mã mời, mã chia sẻ, tên người dùng hoặc mã lớp: chỉ gửi tên nhóm trang. */
const PRIVATE_ID = /^\/(join|verify|recital|u|classes|teach|remote-ensemble)\/([^/]+)/;
/** Trang cố định nằm cạnh các địa chỉ có mã ở trên. */
const FIXED = new Set(["/teach/apply"]);

/** Đường dẫn được phép gửi đi, hoặc null nếu không đo trang này. */
export function cleanPath(pathname: string): string | null {
  if (UNTRACKED.test(pathname)) return null;
  if (FIXED.has(pathname)) return pathname;
  return pathname.replace(PRIVATE_ID, "/$1/[id]");
}

/** Giữ lại tham số chiến dịch, bỏ mọi tham số khác (`next`, mã đăng nhập...). */
export function cleanSearch(search: string): string {
  const out = new URLSearchParams();
  for (const [k, v] of new URLSearchParams(search)) {
    if (/^utm_(source|medium|campaign|content|term)$/.test(k)) out.set(k, v.slice(0, 100));
  }
  const s = out.toString();
  return s ? `?${s}` : "";
}

/** Trang giới thiệu: trong site thì bỏ mã, ngoài site thì chỉ giữ tên miền. */
export function cleanReferrer(referrer: string, origin: string): string {
  try {
    const u = new URL(referrer);
    if (u.origin !== origin) return `${u.origin}/`;
    const p = cleanPath(u.pathname);
    return p ? origin + p : `${origin}/`;
  } catch {
    return "";
  }
}
