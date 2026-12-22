import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanPath, cleanReferrer, cleanSearch, gaIdFrom } from "@/lib/analytics";

test("chỉ nhận mã đo GA4", () => {
  assert.equal(gaIdFrom(" g-abc123def4 "), "G-ABC123DEF4");
  for (const v of [undefined, "", "UA-1234-1", "G-", "G-A'><script>"]) assert.equal(gaIdFrom(v), null);
});

test("không gửi mã mời, mã chia sẻ hay tên người dùng", () => {
  assert.equal(cleanPath("/join/ABC123"), "/join/[id]");
  assert.equal(cleanPath("/u/lan"), "/u/[id]");
  assert.equal(cleanPath("/classes/3b5d-1/live"), "/classes/[id]/live");
  assert.equal(cleanPath("/verify/XYZ"), "/verify/[id]");
  for (const p of ["/", "/ban-nhac/twinkle", "/classes", "/teach/apply", "/learn/l1-1"]) assert.equal(cleanPath(p), p);
});

test("không đo trang phụ huynh và quản trị", () => {
  for (const p of ["/consent/tok", "/guardian/tok", "/admin", "/admin/users"]) assert.equal(cleanPath(p), null);
});

test("chỉ giữ tham số chiến dịch", () => {
  assert.equal(cleanSearch("?next=%2Fjoin%2FABC&utm_source=fb&code=1"), "?utm_source=fb");
  assert.equal(cleanSearch(""), "");
});

test("trang giới thiệu không lộ mã", () => {
  const o = "https://violin.vigebit.app";
  assert.equal(cleanReferrer(`${o}/join/ABC?x=1`, o), `${o}/join/[id]`);
  assert.equal(cleanReferrer(`${o}/consent/tok`, o), `${o}/`);
  assert.equal(cleanReferrer("https://www.google.com/search?q=violin", o), "https://www.google.com/");
  assert.equal(cleanReferrer("", o), "");
});
