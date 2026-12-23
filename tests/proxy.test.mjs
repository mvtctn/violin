import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server.js";
import { proxy } from "../src/proxy.ts";

const go = (path, cookie) => proxy(new NextRequest(`https://violin.test${path}`, cookie ? { headers: { cookie } } : undefined));

test("khách mở Phòng hòa tấu được chuyển sang trang nghe nhạc, giữ nguyên bài", () => {
  const res = go("/ensemble?song=twinkle");
  assert.equal(res.status, 307);
  const to = new URL(res.headers.get("location"));
  assert.equal(to.pathname + to.search, "/nghe-nhac/twinkle");
  const direct = go("/ensemble/twinkle?lang=en");
  assert.equal(direct.status, 307);
  assert.equal(direct.headers.get("location"), "https://violin.test/nghe-nhac/twinkle?lang=en");
});

test("link cũ ?song= chuyển hẳn sang địa chỉ riêng của bài, giữ tham số khác", () => {
  const listen = go("/nghe-nhac?song=twinkle&utm_source=fb");
  assert.equal(listen.status, 308);
  assert.equal(listen.headers.get("location"), "https://violin.test/nghe-nhac/twinkle?utm_source=fb");
  const room = go("/ensemble?song=twinkle&bars=1-4", "violin_session=x");
  assert.equal(room.status, 308);
  assert.equal(room.headers.get("location"), "https://violin.test/ensemble/twinkle?bars=1-4");
  for (const p of ["/nghe-nhac", "/nghe-nhac/twinkle", "/nghe-nhac?song=", "/nghe-nhac?song=..%2Fadmin", "/nghe-nhac?song=%2F%2Fevil.com"]) {
    assert.equal(go(p).headers.get("location"), null, p);
  }
});

test("người có phiên đăng nhập vẫn vào Phòng hòa tấu", () => {
  for (const c of ["__Host-violin_session=x", "violin_session=x"]) {
    assert.equal(go("/ensemble/twinkle", c).headers.get("location"), null);
  }
});

test("?lang= vẫn ghi nhớ ngôn ngữ, kể cả khi chuyển hướng", () => {
  assert.match(go("/ban-nhac?lang=en").headers.get("set-cookie"), /lang=en/);
  const res = go("/ensemble?lang=en");
  assert.equal(res.status, 307);
  assert.match(res.headers.get("set-cookie"), /lang=en/);
  assert.equal(go("/ban-nhac?lang=fr").headers.get("set-cookie"), null);
});
