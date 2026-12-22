import "server-only";
import { createHash } from "node:crypto";
import { BoundedTtlCache, cached } from "./cache";
import { sql } from "./db";

const g = globalThis as unknown as { __violinRevokedCache?: BoundedTtlCache<number> };
function revokedCache() {
  if (!g.__violinRevokedCache) g.__violinRevokedCache = new BoundedTtlCache<number>(5000, 30_000);
  return g.__violinRevokedCache;
}

/** Mã băm một chiều của user_id: đủ để nhận ra phiên cũ, không giữ danh tính người đã xóa. */
export const userHash = (userId: string) => createHash("sha256").update(`violit:${userId}`).digest("hex");

/** Gọi ngay sau khi xóa tài khoản để phiên cũ mất hiệu lực tức thì trên tiến trình này. */
export function markDeleted(userId: string) {
  revokedCache().set(`revoked:${userId}`, Math.floor(Date.now() / 1000));
}

/** Phiên phát hành trước (hoặc đúng) thời điểm tài khoản bị xóa thì không còn giá trị. */
export async function isSessionRevoked(userId: string, issuedAt: number): Promise<boolean> {
  const deletedAt = await cached(revokedCache(), `revoked:${userId}`, async () => {
    try {
      const [row] = await sql()<{ at: number }[]>`
        SELECT floor(extract(epoch FROM deleted_at))::float8 AS at FROM deleted_accounts WHERE user_hash = ${userHash(userId)}`;
      return row?.at ?? 0;
    } catch (e) {
      // Chưa chạy migration 0022: đừng khóa cả ứng dụng (việc xóa tài khoản cũng chưa chạy được khi thiếu bảng).
      if ((e as { code?: string }).code === "42P01") return 0;
      throw e;
    }
  });
  return deletedAt > 0 && issuedAt <= deletedAt;
}
