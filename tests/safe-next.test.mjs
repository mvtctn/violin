import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNext } from "@/lib/safe-next";

test("giữ đường dẫn trong site", () => {
  for (const p of ["/join/ABC123", "/ensemble/twinkle?bars=1-4", "/ban-nhac/twinkle#sheet", "/", "/apify"]) assert.equal(safeNext(p), p);
});

test("bỏ địa chỉ dẫn ra ngoài site", () => {
  for (const p of ["https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "/a\\b", "javascript:alert(1)", "join/ABC", ""]) {
    assert.equal(safeNext(p), null, JSON.stringify(p));
  }
});

test("bỏ trang đăng nhập, API và giá trị lạ", () => {
  for (const p of ["/login", "/login?next=/login", "/api/auth/session", null, undefined, ["/a", "/b"], `/${"a".repeat(400)}`]) assert.equal(safeNext(p), null);
});
