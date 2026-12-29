import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { test } from "node:test";
import { isChallenge, isState, openAppCode, sealAppCode } from "../src/lib/app-code.ts";

process.env.VIBEAUTH_JWT_SECRET = "bi-mat-chi-dung-trong-bai-kiem-tra-0123456789";
const pair = () => {
  const verifier = randomBytes(32).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
};

test("đúng bí mật thì đổi được phiên, và chỉ một lần", async () => {
  const { verifier, challenge } = pair();
  const code = await sealAppCode("phien.cua.toi", challenge);
  assert.ok(!code.includes("phien"));
  assert.equal(await openAppCode(code, verifier), "phien.cua.toi");
  assert.equal(await openAppCode(code, verifier), null);
});

test("sai bí mật, mã bị sửa hoặc ký bằng khóa khác đều bị từ chối", async () => {
  const { verifier, challenge } = pair();
  const code = await sealAppCode("t", challenge);
  assert.equal(await openAppCode(code, pair().verifier), null);
  assert.equal(await openAppCode(`${code.slice(0, -3)}AAA`, verifier), null);
  assert.equal(await openAppCode("rác", verifier), null);
  const old = process.env.VIBEAUTH_JWT_SECRET;
  process.env.VIBEAUTH_JWT_SECRET = "mot-khoa-khac-hoan-toan-0123456789-0123456789";
  assert.equal(await openAppCode(code, verifier), null);
  process.env.VIBEAUTH_JWT_SECRET = old;
  assert.equal(await openAppCode(code, verifier), "t");
});

test("mã quá 60 giây thì hết hạn", async (ctx) => {
  const { verifier, challenge } = pair();
  const code = await sealAppCode("t", challenge);
  ctx.mock.timers.enable({ apis: ["Date"], now: Date.now() + 62_000 });
  assert.equal(await openAppCode(code, verifier), null);
});

test("chỉ nhận challenge và state đúng dạng, để không chèn được gì vào địa chỉ", () => {
  assert.ok(isChallenge(pair().challenge));
  assert.ok(isState("abcdefghijklmnop"));
  for (const v of ["", "a&b=ccccccccccccccc", ["x"], undefined, "a".repeat(80)]) assert.ok(!isChallenge(v) && !isState(v));
});
