// Chặn cú pháp mà iPad cũ (iPadOS 15.4 tới 16.3) không đọc được: một tệp hỏng là cả trang không chạy, nút bấm nào cũng chết.
// Chạy tự động sau `next build`.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "acorn";

const dir = join(".next", "static");
const files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js"));
const bad = [];

function walk(node, file) {
  if (!node || typeof node.type !== "string") return;
  if (node.type === "StaticBlock") bad.push(`${file}: khối static {} trong class`);
  if (node.type === "Literal" && node.regex && /\(\?<[=!]/.test(node.regex.pattern)) bad.push(`${file}: lookbehind trong biểu thức chính quy`);
  for (const v of Object.values(node)) {
    if (Array.isArray(v)) for (const x of v) walk(x, file);
    else if (v && typeof v === "object") walk(v, file);
  }
}

for (const f of files) {
  try {
    walk(parse(readFileSync(join(dir, f), "utf8"), { ecmaVersion: 2022, sourceType: "module", allowReturnOutsideFunction: true }), f);
  } catch (e) {
    bad.push(`${f}: ${e.message}`);
  }
}
if (bad.length) {
  console.error(`[check-old-safari] iPad cũ không chạy được:\n${[...new Set(bad)].join("\n")}`);
  process.exit(1);
}
console.log(`[check-old-safari] ${files.length} tệp đọc được trên Safari 15.4`);
