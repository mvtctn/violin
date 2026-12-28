import { ImageResponse } from "next/og";
import { appIconSvg, COLORS, faviconSvg } from "@/lib/brand";

/** Icon PNG cho PWA / Apple / Favicon (16–512). Cỡ ≥ 64 dùng appIconSvg; < 64 dùng faviconSvg. */
export async function GET(req: Request, ctx: { params: Promise<{ size: string }> }) {
  const n = Number((await ctx.params).size);
  const allowed = [16, 32, 48, 64, 96, 180, 192, 512];
  const size = allowed.includes(n) ? n : 192;
  const maskable = new URL(req.url).searchParams.has("maskable");
  const svg = size < 64 ? faviconSvg() : appIconSvg({ maskable });
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          // iOS tô đen chỗ trong suốt ở bốn góc
          background: maskable || size === 180 ? COLORS.night : "transparent",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={size} height={size} alt="" />
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=604800, immutable" } },
  );
}
