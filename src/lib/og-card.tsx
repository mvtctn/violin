import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { COLORS, markSvg } from "@/lib/brand";

async function loadFont(weight: 400 | 700) {
  const file = weight === 700 ? "BeVietnamPro-Bold.ttf" : "BeVietnamPro-Regular.ttf";
  return readFile(join(process.cwd(), "src/assets/fonts", file)).catch(() => null);
}

export async function renderShareOgImage(opts: {
  badge: string;
  title: string;
  subtitle: string;
  stat?: string;
  footer?: string;
}) {
  const [regular, bold] = await Promise.all([loadFont(400), loadFont(700)]);
  const fonts = [
    regular && { name: "BVP", data: regular, weight: 400 as const },
    bold && { name: "BVP", data: bold, weight: 700 as const },
  ].filter(Boolean) as { name: string; data: Buffer; weight: 400 | 700 }[];

  const mark = `data:image/svg+xml;base64,${Buffer.from(markSvg()).toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #171020 0%, #2A1B37 60%, #1C1327 100%)",
          color: COLORS.cream,
          fontFamily: "BVP",
          padding: 56,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mark} width={56} height={56} alt="Violit" />
            <span style={{ fontSize: 28, fontWeight: 700, color: COLORS.gold }}>Violit</span>
          </div>
          <div
            style={{
              padding: "10px 22px",
              borderRadius: 999,
              border: "2px solid rgba(207,165,91,0.5)",
              background: "rgba(207,165,91,0.14)",
              color: COLORS.goldLight,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: 1.5,
            }}
          >
            {opts.badge}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {opts.stat && (
            <div style={{ fontSize: 64, fontWeight: 700, color: COLORS.gold, lineHeight: 1.1 }}>{opts.stat}</div>
          )}
          <div style={{ fontSize: 52, fontWeight: 700, color: COLORS.cream, lineHeight: 1.2 }}>{opts.title}</div>
          <div style={{ fontSize: 26, color: "#D4C4DF", lineHeight: 1.4 }}>{opts.subtitle}</div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: 22,
            fontSize: 20,
            color: "#A896BA",
          }}
        >
          <span>{opts.footer ?? "violin.vigebit.app · Học Violin Online Miễn Phí"}</span>
          <span style={{ color: COLORS.teal }}>violin.vigebit.app</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts },
  );
}
