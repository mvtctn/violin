import { assetLinks } from "@/lib/android-app";

// Đọc biến môi trường lúc chạy, để thêm khóa của Google Play mà không phải build lại
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(assetLinks(process.env.ANDROID_CERT_SHA256), { headers: { "Cache-Control": "public, max-age=3600" } });
}
