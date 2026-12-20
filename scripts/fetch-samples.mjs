#!/usr/bin/env node
/**
 * Tải bộ mẫu FluidR3_GM (MIT) từ gleitz/midi-js-soundfonts về public/samples/fluidr3/
 * để tự host 100% cục bộ cho smplr (không gọi CDN ngoài khi chạy app).
 */
import { createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { gzipSync } from "node:zlib";

const ROOT = resolve(process.cwd());
const SAMPLES = join(ROOT, "public", "samples");
const OUT = join(SAMPLES, "fluidr3");

const INSTRUMENTS = ["violin", "viola", "cello", "acoustic_grand_piano", "harpsichord"];
const FORMATS = ["mp3"]; // MP3 được hỗ trợ trên mọi trình duyệt (Chrome, Firefox, Edge, Safari/iOS) và giữ tổng dung lượng < 20 MB

async function downloadGzip(url, destGz) {
  if (existsSync(destGz) && statSync(destGz).size > 1024) return;
  const res = await fetch(url, { headers: { "User-Agent": "Violit-FluidR3-Fetcher/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(destGz, gzipSync(buf, { level: 9 }));
}

function dirSize(dir) {
  if (!existsSync(dir)) return 0;
  let total = 0;
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name);
    total += f.isDirectory() ? dirSize(p) : statSync(p).size;
  }
  return total;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  for (const inst of INSTRUMENTS) {
    for (const fmt of FORMATS) {
      const file = `${inst}-${fmt}.js`;
      const url = `https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/${file}`;
      console.log(`Downloading & gzipping ${file}...`);
      await downloadGzip(url, join(OUT, `${file}.gz`));
    }
  }
  // Dọn các thư mục/file mẫu cũ không dùng để giữ tổng public/samples dưới 20 MB
  for (const legacy of ["violin", "cello", "piano"]) {
    const p = join(SAMPLES, legacy);
    if (existsSync(p)) rmSync(p, { recursive: true, force: true });
  }
  for (const f of readdirSync(OUT)) {
    if (f.endsWith("-ogg.js") || f.endsWith("-mp3.js")) rmSync(join(OUT, f), { force: true });
  }
  const mb = (dirSize(SAMPLES) / (1024 * 1024)).toFixed(2);
  console.log(`✅ Done! Total public/samples size: ${mb} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
