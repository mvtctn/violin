import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
          { key: "Permissions-Policy", value: "microphone=(self), camera=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
