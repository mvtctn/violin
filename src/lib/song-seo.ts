/** Phần đuôi " · Violit" do layout tự thêm vào tiêu đề. */
const SUFFIX = " · Violit".length;
/** Google thường cắt tiêu đề quanh 60 ký tự. */
const MAX_TITLE = 60;

/** Tiêu đề trang bản nhạc: chọn mẫu đầy đủ nhất mà vẫn không bị cắt trên trang tìm kiếm. */
export function songPageTitle(title: string, altTitle: string | null, en: boolean): string {
  const long = en ? "Violin Sheet Music & Audio" : "Sheet Violin & Nghe Mẫu";
  const short = en ? "Violin Sheet Music" : "Sheet Violin";
  const both = altTitle && altTitle !== title ? `${title} (${altTitle})` : null;
  const options = [both && `${both} – ${long}`, both && `${both} – ${short}`, `${title} – ${long}`, `${title} – ${short}`];
  return options.find((o): o is string => !!o && o.length + SUFFIX <= MAX_TITLE) ?? `${title} – ${short}`;
}
