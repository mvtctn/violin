import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";

const root = new URL("../", import.meta.url);

test("xóa tài khoản: xử lý mọi bảng trỏ tới hồ sơ, sót một bảng là lệnh xóa bị chặn", async () => {
  const code = await readFile(new URL("src/lib/delete-account.ts", root), "utf8");
  const dir = new URL("database/migrations/", root);
  const missing = new Set();
  let found = 0;
  for (const f of (await readdir(dir)).filter((n) => n.endsWith(".sql"))) {
    let table = "";
    for (const line of (await readFile(new URL(f, dir), "utf8")).split("\n")) {
      table = /(?:CREATE TABLE IF NOT EXISTS|ALTER TABLE(?: IF EXISTS)?) (\w+)/.exec(line)?.[1] ?? table;
      if (!/REFERENCES profiles\s*\(/.test(line)) continue;
      found++;
      if (!new RegExp(`(?:DELETE FROM|UPDATE) ${table}\\b`).test(code)) missing.add(table);
    }
  }
  assert.ok(found > 20);
  assert.deepEqual([...missing], []);
});
