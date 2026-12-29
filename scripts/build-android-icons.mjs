// Dựng biểu tượng Android (VectorDrawable) từ hình logo gốc trong src/lib/brand.ts.
// Chạy lại khi đổi logo: node scripts/build-android-icons.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { COLORS, MARK_PALETTES, MARK_PATHS, markShapesMarkup } from "../src/lib/brand.ts";

const OUT = new URL("../android/app/src/main/res/drawable/", import.meta.url);
const WHITE = "#FFFFFF";
const M = MARK_PATHS;
const n = (v) => Number(v.toFixed(3));

const group = (attrs, body) => `<group ${Object.entries(attrs).map(([k, v]) => `android:${k}="${v}"`).join(" ")}>${body}</group>`;
const fill = (d, color) => `<path android:pathData="${d}" android:fillColor="${color}"/>`;
const stroke = (d, color, width) => `<path android:pathData="${d}" android:strokeColor="${color}" android:strokeWidth="${width}" android:strokeLineCap="round"/>`;
const dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const rect = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;

/** Cùng hình với markShapesMarkup() trong brand.ts. `flat`: chỉ còn bóng một màu, cho biểu tượng đơn sắc. */
function mark(p, { flat = false, bow = true } = {}) {
  const detail = flat
    ? ""
    : fill(dot(3, 13, 8), p.dark) +
      fill(dot(5, 12, 3.5), p.body) +
      fill(M.fingerboard, p.dark) +
      fill(M.tailpiece, p.dark) +
      stroke(M.fLeft, p.dark, 7) +
      stroke(M.fRight, p.dark, 7) +
      [[-26, 297, 5.5], [26, 297, 5.5], [-40, 354, 6.5], [40, 354, 6.5]].map((c) => fill(dot(...c), p.dark)).join("") +
      fill(M.bridge, p.line) +
      M.strings.map((x) => stroke(`M${n(x * 0.7)} 44L${n(x * 1.6)} 392`, p.line, 1.6)).join("");
  const violin = group(
    { translateX: 256, translateY: 256, rotation: M.tilt, scaleX: 0.9, scaleY: 0.9 },
    group({ translateY: -223 }, group({ scaleX: 0.86 }, fill(M.body, p.body)) + [M.neck, M.pegbox, dot(0, 14, 17), M.pegs].map((d) => fill(d, p.body)).join("") + detail),
  );
  if (!bow) return violin;
  return (
    violin +
    group(
      { translateX: 214, translateY: 322, rotation: M.bowAngle },
      fill(M.bowStick, p.line) + fill(M.bowTip, p.line) + fill(rect(-9, 112, 18, 34), p.body) + fill(rect(-5, 150, 10, 16), p.line),
    )
  );
}

function save(name, dp, scale, body) {
  const off = n((512 - 512 * scale) / 2);
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<!-- Tệp sinh tự động bởi scripts/build-android-icons.mjs, đừng sửa tay -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${dp}dp" android:height="${dp}dp" android:viewportWidth="512" android:viewportHeight="512">
${group({ translateX: off, translateY: off, scaleX: scale, scaleY: scale }, body).replaceAll("><", ">\n<")}
</vector>
`;
  writeFileSync(new URL(`${name}.xml`, OUT), xml);
}

const mono = { body: WHITE, dark: COLORS.night, line: WHITE };
// Biểu tượng thích ứng 108dp chỉ chắc chắn thấy vòng tròn 66dp ở giữa
save("ic_launcher_foreground", 108, 0.58, mark(MARK_PALETTES.dark));
save("ic_launcher_monochrome", 108, 0.58, mark(mono, { flat: true }));
save("splash", 192, 1, mark(MARK_PALETTES.dark));
save("ic_notification", 24, 1.05, mark(mono, { flat: true, bow: false }));

// Biểu tượng iPhone, iPad: ảnh vuông 1024 không trong suốt, hệ điều hành tự bo góc
const s = 1024 * 1.08;
// Hình đàn lệch trong khung 512, tâm thật ở (192, 260): dời để nằm giữa biểu tượng
const x = 512 - (192.3 * s) / 512;
const y = 512 - (260.2 * s) / 512;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${COLORS.night}"/><svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 512 512">${markShapesMarkup(MARK_PALETTES.dark)}</svg></svg>`;
await sharp(Buffer.from(svg)).removeAlpha().png().toFile(fileURLToPath(new URL("../mobile/assets/icon-ios.png", import.meta.url)));
