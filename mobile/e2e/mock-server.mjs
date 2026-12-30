// Máy chủ giả để chạy thử ứng dụng trên máy ảo mà không cần cơ sở dữ liệu hay tài khoản thật.
// Dùng: node e2e/mock-server.mjs [cổng]. Ứng dụng phải dựng với EXPO_PUBLIC_SITE=http://localhost:<cổng>.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const DATA = JSON.parse(readFileSync(new URL("./fixtures.json", import.meta.url), "utf8"));
const port = Number(process.argv[2] ?? 3000);

createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const send = (status, body, headers = {}) => {
    console.log(req.method, status, url.pathname);
    res.writeHead(status, { "Content-Type": "application/json", ...headers }).end(typeof body === "string" ? body : JSON.stringify(body));
  };
  // Đăng nhập: trả mã về ứng dụng ngay, không hỏi mật khẩu
  if (url.pathname === "/ung-dung/dang-nhap") return send(302, "", { Location: `violit://auth?code=test&state=${encodeURIComponent(url.searchParams.get("state") ?? "")}` });
  if (url.pathname === "/api/auth/app-token") return send(200, { token: "test", expiresAt: Date.now() + 864e5 });
  // MOCK_APK=9.9.9 để thử lời mời tải bản cài mới
  if (url.pathname === "/api/app/version") return send(200, { android: { version: process.env.MOCK_APK ?? "0.0.0", url: "https://github.com/mvtctn/violin/releases/download/test/test.apk" } });
  if (url.pathname === "/api/auth/app-web") return send(200, "<!doctype html><meta name=viewport content='width=device-width'><main><h1>Web</h1><p>Test page</p></main>", { "Content-Type": "text/html" });
  // Kho bài: ngắt kết nối để ứng dụng dùng kho đóng sẵn, nhờ vậy thử luôn được lúc mất mạng
  if (/^\/api\/(app\/songs$|songs\/)/.test(url.pathname)) {
    console.log("DROP", url.pathname);
    return req.socket.destroy();
  }
  if (req.method === "GET" && DATA[url.pathname]) return send(200, DATA[url.pathname]);
  send(req.method === "GET" ? 404 : 200, req.method === "GET" ? { error: "not_found" } : { ok: true });
}).listen(port, () => console.log(`http://localhost:${port}`));
