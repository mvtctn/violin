import { ImageResponse } from "next/og";
import { ICON_SVG } from "@/lib/brand";

/** Icon PNG cho PWA / Apple (180, 192, 512). ?maskable=1 chừa vùng an toàn. */
export async function GET(req: Request, ctx: { params: Promise<{ size: string }> }) {
  const n = Number((await ctx.params).size);
  const size = [180, 192, 512].includes(n) ? n : 192;
  const maskable = new URL(req.url).searchParams.has("maskable");
  const src = `data:image/svg+xml;base64,${Buffer.from(ICON_SVG).toString("base64")}`;
  const inner = maskable ? Math.round(size * 0.8) : size;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0f0b12" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={inner} height={inner} alt="" />
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=604800, immutable" } },
  );
}
