import { ImageResponse } from "next/og";
import { appIconSvg, COLORS } from "@/lib/brand";
import { SPLASH } from "@/lib/splash";

/** Ảnh màn hình chờ cho iPhone/iPad, `size` dạng 1170x2532. */
export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size } = await ctx.params;
  if (!SPLASH.some((s) => s.size === size)) return new Response("Not found", { status: 404 });
  const [width, height] = size.split("x").map(Number);
  const icon = Math.round(Math.min(width, height) * 0.3);
  const src = `data:image/svg+xml;base64,${Buffer.from(appIconSvg({ maskable: true })).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: COLORS.night }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={icon} height={icon} alt="" />
      </div>
    ),
    { width, height, headers: { "Cache-Control": "public, max-age=604800, immutable" } },
  );
}
