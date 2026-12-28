import type { NextConfig } from "next";

/** Vigebit hiển thị bản xem trước của ứng dụng trong khung nhúng. */
const FRAME_ANCESTORS = "frame-ancestors 'self' https://vigebit.com https://*.vigebit.com";

/** Mới ở chế độ chỉ báo cáo: trình duyệt ghi vi phạm vào console chứ chưa chặn. */
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://api.vigebit.com https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob: data:",
  "connect-src 'self' blob: data: https://api.vigebit.com https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com",
  "worker-src 'self' blob:",
  "frame-src 'self' https://api.vigebit.com",
  "form-action 'self'",
].join("; ");

// Mã của lần build này, để ứng dụng đã cài nhận ra khi có bản mới. Đặt vào môi trường để mọi tiến trình build dùng chung một mã.
process.env.NEXT_PUBLIC_BUILD_ID ??= Date.now().toString(36);

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BUILD_ID: process.env.NEXT_PUBLIC_BUILD_ID },
  // Vigebit chạy app Next.js dạng node-standalone.
  output: "standalone",
  poweredByHeader: false,
  images: { unoptimized: true },
  outputFileTracingExcludes: {
    "/*": ["./node_modules/@img/**/*", "./node_modules/sharp/**/*"],
    "/**/*": ["./node_modules/@img/**/*", "./node_modules/sharp/**/*"],
  },
  outputFileTracingIncludes: {
    "/api/certificates/[levelId]": ["./src/assets/fonts/**/*"],
    "/opengraph-image": ["./src/assets/fonts/**/*"],
    "/api/og/share": ["./src/assets/fonts/**/*"],
    "/ban-nhac/[slug]/opengraph-image": ["./src/assets/fonts/**/*"],
    "/verify/[code]/opengraph-image": ["./src/assets/fonts/**/*"],
    "/recital/[code]/opengraph-image": ["./src/assets/fonts/**/*"],
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "Content-Security-Policy", value: `${FRAME_ANCESTORS}; object-src 'none'; base-uri 'self'` },
          { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
          { key: "Permissions-Policy", value: "microphone=(self), camera=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
