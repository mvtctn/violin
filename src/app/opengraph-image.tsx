import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ICON_SVG } from "@/lib/brand";

export const alt = "Violit – Học Violin online miễn phí cho người mới";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function font(weight: 400 | 700) {
  const p = join(process.cwd(), `node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-vietnamese-${weight}-normal.woff`);
  return readFile(p).catch(() => null);
}

export default async function OG() {
  const [regular, bold] = await Promise.all([font(400), font(700)]);
  const fonts = [regular && { name: "BVP", data: regular, weight: 400 as const }, bold && { name: "BVP", data: bold, weight: 700 as const }].filter(Boolean) as { name: string; data: Buffer; weight: 400 | 700 }[];
  const icon = `data:image/svg+xml;base64,${Buffer.from(ICON_SVG).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "linear-gradient(135deg,#231a2c,#0f0b12)", color: "#f6eddf", fontFamily: "BVP", padding: 70, alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontSize: 32, color: "#e2b45b", fontWeight: 700, letterSpacing: 6 }}>VIOLIT</div>
          <div style={{ fontSize: 70, fontWeight: 700, lineHeight: 1.08, marginTop: 18 }}>Học Violin từ con số 0</div>
          <div style={{ fontSize: 28, marginTop: 22, color: "#cbbfae" }}>8 cấp độ · Hòa tấu mẫu thật · Tuner YIN · Drone · Lớp học · Chứng chỉ QR</div>
          <div style={{ display: "flex", marginTop: 38, background: "#e2b45b", color: "#1b1206", padding: "14px 30px", borderRadius: 999, fontSize: 28, fontWeight: 700, alignSelf: "flex-start" }}>Miễn phí · Song ngữ VI/EN</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={icon} width={380} height={380} alt="" style={{ borderRadius: 80 }} />
      </div>
    ),
    { ...size, fonts },
  );
}
