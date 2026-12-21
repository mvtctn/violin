import { rmSync, existsSync } from "node:fs";
import { join } from "node:path";

// images: { unoptimized: true } is enabled and next/image is unused.
// Remove unused sharp native/wasm binaries from standalone trace to stay under the 35 MB bundle limit.
const targets = [
  join(".next", "standalone", "node_modules", "@img", "sharp-wasm32"),
  join(".next", "standalone", "node_modules", "@img", "sharp-win32-x64"),
  join(".next", "standalone", "node_modules", "@img", "sharp-linux-x64"),
  join(".next", "standalone", "node_modules", "@img", "sharp-libvips-linux-x64"),
  join(".next", "standalone", "node_modules", "@img", "sharp-darwin-arm64"),
  join(".next", "standalone", "node_modules", "@img", "sharp-darwin-x64"),
];

for (const dir of targets) {
  if (existsSync(dir)) {
    rmSync(dir, { recursive: true, force: true });
    console.log(`[prune-standalone] removed ${dir}`);
  }
}
