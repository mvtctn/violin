// Cho `node --test` đọc thẳng mã TypeScript của dự án (alias "@/", bỏ đuôi .ts).
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const src = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src");
registerHooks({
  resolve(spec, ctx, next) {
    // Gói next không khai báo "exports", nên Node cần đuôi .js
    if (spec === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    if (spec === "next/server") return next("next/server.js", ctx);
    let base = null;
    if (spec.startsWith("@/")) base = path.join(src, spec.slice(2));
    else if (spec.startsWith(".") && ctx.parentURL?.endsWith(".ts")) base = path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec);
    if (base && !path.extname(base) && existsSync(`${base}.ts`)) return next(pathToFileURL(`${base}.ts`).href, ctx);
    return next(spec, ctx);
  },
});
