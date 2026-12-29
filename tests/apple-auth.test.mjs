import assert from "node:assert/strict";
import { test } from "node:test";
import { exportJWK, exportPKCS8, generateKeyPair, jwtVerify, SignJWT } from "jose";

process.env.VIBEAUTH_JWT_SECRET = "x".repeat(40);
const a = await import("../src/lib/apple-auth.ts");
const mine = await generateKeyPair("ES256", { extractable: true });
const apple = await generateKeyPair("RS256", { extractable: true });
const p8 = await exportPKCS8(mine.privateKey);
const cfg = { clientId: "app.test.web", teamId: "TEAM", keyId: "KEY", privateKey: p8.replace(/\n/g, " ") };
const NONCE = "n".repeat(32);

/** Máy chủ Apple giả: ký id_token theo ý từng bài thử. */
let claims = {};
let signer = apple.privateKey;
let sent = null;
globalThis.fetch = async (url, init) => {
  if (String(url).endsWith("/auth/keys")) return Response.json({ keys: [{ ...(await exportJWK(apple.publicKey)), kid: "k1", alg: "RS256", use: "sig" }] });
  sent = new URLSearchParams(init.body);
  const { iss = "https://appleid.apple.com", aud = cfg.clientId, exp = "5m", ...rest } = claims;
  const id_token = await new SignJWT({ nonce: NONCE, email: "An@Example.com", email_verified: "true", ...rest }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setSubject("001.abc").setIssuer(iss).setAudience(aud).setIssuedAt().setExpirationTime(exp).sign(signer);
  return Response.json({ id_token, refresh_token: "r1" });
};
const run = (c = {}, key = apple.privateKey) => ((claims = c), (signer = key), a.exchangeCode(cfg, "code", "https://x/cb", NONCE));

test("apple: đổi mã đúng thì nhận danh tính, khóa bí mật ký đúng kiểu", async () => {
  const r = await run();
  assert.deepEqual(r, { user: { sub: "001.abc", email: "an@example.com", realEmail: true }, refreshToken: "r1" });
  assert.equal(sent.get("grant_type"), "authorization_code");
  const { payload } = await jwtVerify(sent.get("client_secret"), mine.publicKey, { issuer: "TEAM", subject: cfg.clientId, audience: "https://appleid.apple.com" });
  assert.ok(payload.exp - payload.iat <= 300);
});

test("apple: từ chối danh tính sai nơi nhận, sai nơi cấp, hết hạn, sai nonce, chữ ký giả", async () => {
  assert.equal(await run({ nonce: "khác" }), null);
  await assert.rejects(run({ aud: "app.khac" }));
  await assert.rejects(run({ iss: "https://evil.test" }));
  await assert.rejects(run({ exp: Math.floor(Date.now() / 1000) - 600 }));
  await assert.rejects(run({}, (await generateKeyPair("RS256")).privateKey));
});

test("apple: email ẩn hoặc chưa xác minh không được dùng để ghép tài khoản", async () => {
  assert.equal((await run({ email: "x@privaterelay.appleid.com" })).user.realEmail, false);
  assert.equal((await run({ is_private_email: "true" })).user.realEmail, false);
  assert.deepEqual((await run({ email_verified: false })).user, { sub: "001.abc", email: null, realEmail: false });
});

test("apple: cookie đăng nhập dở chỉ mở được với đúng state", async () => {
  const flow = { state: "s1", nonce: NONCE, next: "/learn" };
  const c = await a.sealFlow(flow);
  assert.deepEqual(await a.openFlow(c, "s1"), flow);
  assert.equal(await a.openFlow(c, "s2"), null);
  assert.equal(await a.openFlow(undefined, undefined), null);
  assert.equal(await a.openFlow(`${c}x`, "s1"), null);
  assert.equal(await a.openFlow(await a.sealRefresh("r"), undefined), null);
});

test("apple: đọc được khóa .p8 dù dán nhiều dòng, một dòng hay có \\n", () => {
  const der = (k) => k.export({ format: "der", type: "pkcs8" }).toString("base64");
  const want = der(a.readP8(p8));
  assert.equal(der(a.readP8(p8.replace(/\n/g, ""))), want);
  assert.equal(der(a.readP8(p8.replace(/\n/g, "\\n"))), want);
  assert.throws(() => a.readP8("không phải khóa"));
});

test("apple: tên trong biểu mẫu", () => {
  assert.equal(a.appleName('{"name":{"firstName":"Lan","lastName":"Vũ"}}'), "Lan Vũ");
  for (const bad of ["{", null, '{"name":{"firstName":5}}', "null"]) assert.equal(a.appleName(bad), null);
});
