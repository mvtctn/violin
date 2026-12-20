import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import QRCode from "qrcode";

let cachedRegular: Uint8Array | null = null;
let cachedBold: Uint8Array | null = null;

async function loadFonts() {
  const dir = path.join(process.cwd(), "src", "assets", "fonts");
  if (!cachedRegular) cachedRegular = await readFile(path.join(dir, "BeVietnamPro-Regular.ttf"));
  if (!cachedBold) cachedBold = await readFile(path.join(dir, "BeVietnamPro-Bold.ttf"));
  return { regular: cachedRegular, bold: cachedBold };
}

/** Dựng PDF chứng chỉ A4 ngang song ngữ VI/EN có đủ dấu tiếng Việt (Be Vietnam Pro OFL). */
export async function buildCertificatePdf(opts: {
  holderName: string;
  levelOrder: number;
  levelTitleVi: string;
  levelTitleEn: string;
  issuedDate: string;
  code: string;
  verifyUrl: string;
}): Promise<Uint8Array> {
  const { regular, bold } = await loadFonts();
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);

  const fontReg = await pdf.embedFont(regular, { subset: true });
  const fontBold = await pdf.embedFont(bold, { subset: true });

  const W = 842;
  const H = 595; // A4 landscape
  const page = pdf.addPage([W, H]);

  const gold = rgb(0.89, 0.71, 0.36);
  const goldSoft = rgb(0.65, 0.50, 0.24);
  const cream = rgb(0.98, 0.96, 0.92);
  const muted = rgb(0.76, 0.72, 0.68);
  const teal = rgb(0.37, 0.70, 0.63);
  const rose = rgb(0.77, 0.36, 0.54);

  // Background + double decorative border
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.055, 0.039, 0.082) });
  page.drawRectangle({ x: 22, y: 22, width: W - 44, height: H - 44, borderColor: gold, borderWidth: 2.5 });
  page.drawRectangle({ x: 32, y: 32, width: W - 64, height: H - 64, borderColor: goldSoft, borderWidth: 0.9 });

  for (const [cx, cy] of [
    [32, 32],
    [W - 32, 32],
    [32, H - 32],
    [W - 32, H - 32],
  ]) {
    page.drawCircle({ x: cx, y: cy, size: 4, color: gold });
  }

  // Violit emblem (V bow mark + flame spark)
  const logoX = W / 2;
  const logoY = H - 72;
  page.drawCircle({ x: logoX, y: logoY, size: 22, color: rgb(0.14, 0.09, 0.2), borderColor: gold, borderWidth: 1.5 });
  page.drawLine({ start: { x: logoX - 9, y: logoY + 10 }, end: { x: logoX, y: logoY - 11 }, thickness: 3, color: gold });
  page.drawLine({ start: { x: logoX + 9, y: logoY + 10 }, end: { x: logoX, y: logoY - 11 }, thickness: 3, color: rose });
  page.drawCircle({ x: logoX, y: logoY + 5, size: 2.6, color: cream });

  const drawCentered = (text: string, y: number, size: number, font: typeof fontBold, color: typeof gold) => {
    const w = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: (W - w) / 2, y, size, font, color });
  };

  drawCentered("CHỨNG NHẬN HOÀN THÀNH", H - 122, 22, fontBold, gold);
  drawCentered("CERTIFICATE OF COMPLETION", H - 144, 11, fontReg, muted);

  drawCentered("Trân trọng trao cho  /  Awarded to", H - 188, 12, fontReg, muted);

  // Auto-shrink long names to fit comfortably within margins
  const safeName = (opts.holderName || "Học viên Violit").trim();
  const maxNameWidth = W - 140;
  let nameSize = 36;
  while (nameSize > 16 && fontBold.widthOfTextAtSize(safeName, nameSize) > maxNameWidth) {
    nameSize -= 1;
  }
  drawCentered(safeName, H - 242, nameSize, fontBold, cream);

  page.drawLine({
    start: { x: W / 2 - 190, y: H - 258 },
    end: { x: W / 2 + 190, y: H - 258 },
    thickness: 0.8,
    color: goldSoft,
  });

  drawCentered("Đã hoàn thành xuất sắc  /  Has successfully completed", H - 286, 12, fontReg, muted);
  const lvlLineVi = `Cấp độ ${opts.levelOrder}: ${opts.levelTitleVi}`;
  let lvlSize = 18;
  while (lvlSize > 12 && fontBold.widthOfTextAtSize(lvlLineVi, lvlSize) > maxNameWidth) lvlSize -= 1;
  drawCentered(lvlLineVi, H - 318, lvlSize, fontBold, gold);
  drawCentered(`Level ${opts.levelOrder}: ${opts.levelTitleEn}`, H - 339, 12, fontReg, teal);

  drawCentered(`Ngày cấp / Issued: ${opts.issuedDate}   •   Mã xác minh / Verify code: ${opts.code}`, H - 376, 11, fontReg, muted);

  const qrPng = await QRCode.toBuffer(opts.verifyUrl, { width: 140, margin: 1 });
  const qrImg = await pdf.embedPng(qrPng);
  page.drawImage(qrImg, { x: (W - 96) / 2, y: 80, width: 96, height: 96 });
  drawCentered(opts.verifyUrl, 62, 8.5, fontReg, muted);

  // Signature block on bottom-right
  page.drawLine({ start: { x: W - 240, y: 112 }, end: { x: W - 75, y: 112 }, thickness: 0.8, color: goldSoft });
  const sigW = fontBold.widthOfTextAtSize("Violit Academy", 13);
  page.drawText("Violit Academy", { x: W - 157.5 - sigW / 2, y: 94, size: 13, font: fontBold, color: gold });
  const roleText = "Chữ ký xác nhận / Authorized";
  const roleW = fontReg.widthOfTextAtSize(roleText, 8.5);
  page.drawText(roleText, { x: W - 157.5 - roleW / 2, y: 80, size: 8.5, font: fontReg, color: muted });

  // Issue label on bottom-left
  page.drawText("Xác thực trực tuyến qua mã QR", { x: 75, y: 96, size: 9.5, font: fontReg, color: cream });
  page.drawText("Scan QR code to verify authenticity", { x: 75, y: 82, size: 8, font: fontReg, color: muted });

  return pdf.save();
}
