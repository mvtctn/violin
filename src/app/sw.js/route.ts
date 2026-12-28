import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Dựng một lần lúc build, máy chủ chạy thật không cần tệp nguồn
export const dynamic = "force-static";

export async function GET() {
  const src = await readFile(join(process.cwd(), "src", "sw", "sw.js"), "utf8");
  return new Response(src.replace('"__BUILD__"', JSON.stringify(process.env.NEXT_PUBLIC_BUILD_ID ?? "dev")), {
    headers: { "Content-Type": "text/javascript; charset=utf-8" },
  });
}
