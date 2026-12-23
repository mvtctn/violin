import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server.js";
import { proxy } from "../src/proxy.ts";

const go = (path, cookie) => proxy(new NextRequest(`https://violin.test${path}`, cookie ? { headers: { cookie } } : undefined));

test("khách mở Phòng hòa tấu được chuyển sang trang nghe nhạc, giữ nguyên bài", () => {
  const res = go("/ensemble?song=twinkle");
  assert.equal(res.status, 307);
  const to = new URL(res.headers.get("location"));
  assert.equal(to.pathname + to.search, "/nghe-nhac?song=twinkle");
});

test("người có phiên đăng nhập vẫn vào Phòng hòa tấu", () => {
  for (const c of ["__Host-violin_session=x", "violin_session=x"]) {
    assert.equal(go("/ensemble?song=twinkle", c).headers.get("location"), null);
  }
});

test("?lang= vẫn ghi nhớ ngôn ngữ, kể cả khi chuyển hướng", () => {
  assert.match(go("/ban-nhac?lang=en").headers.get("set-cookie"), /lang=en/);
  const res = go("/ensemble?lang=en");
  assert.equal(res.status, 307);
  assert.match(res.headers.get("set-cookie"), /lang=en/);
  assert.equal(go("/ban-nhac?lang=fr").headers.get("set-cookie"), null);
});
