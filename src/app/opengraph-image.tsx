import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { COLORS, lockupStackedSvg, TAGLINES } from "@/lib/brand";
import { getLang } from "@/i18n/server";

export const alt = "Violit – Thắp sáng tiếng đàn của bạn";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

async function font(weight: 400 | 700) {
  const file = weight === 700 ? "BeVietnamPro-Bold.ttf" : "BeVietnamPro-Regular.ttf";
  const bundled = join(process.cwd(), "src/assets/fonts", file);
  return readFile(bundled).catch(() => null);
}

export default async function OG() {
  const [lang, regular, bold] = await Promise.all([getLang(), font(400), font(700)]);
  const fonts = [
    regular && { name: "BVP", data: regular, weight: 400 as const },
    bold && { name: "BVP", data: bold, weight: 700 as const },
  ].filter(Boolean) as { name: string; data: Buffer; weight: 400 | 700 }[];

  const lockup = `data:image/svg+xml;base64,${Buffer.from(lockupStackedSvg({ onLight: false })).toString("base64")}`;
  const tagline = lang === "en" ? TAGLINES.en : TAGLINES.vi;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: COLORS.night,
          color: COLORS.cream,
          fontFamily: "BVP",
          padding: 48,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={lockup} height={380} alt="Violit" />
        <div
          style={{
            marginTop: 28,
            fontSize: 30,
            color: COLORS.goldLight,
            letterSpacing: 1.5,
          }}
        >
          {tagline}
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
