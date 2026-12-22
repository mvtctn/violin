import "server-only";
import type { TransactionSql } from "postgres";
import { bumpRoom } from "./live-hub";
import { invalidateProfileCache } from "./progress";
import { invalidateRecital } from "./recital-cache";

/**
 * Phụ huynh rút hoặc từ chối đồng ý: gỡ mọi thứ công khai và đưa trẻ ra khỏi lớp, dự án, phòng trực tiếp.
 * Chạy trong giao dịch của nơi gọi; gọi hàm trả về sau khi giao dịch đã xong. Dữ liệu học của trẻ vẫn giữ nguyên.
 */
export async function withdrawMinorExposure(tx: TransactionSql, userId: string): Promise<() => void> {
  await tx`UPDATE profiles SET public_profile = false, show_on_leaderboard = false, updated_at = now() WHERE user_id = ${userId}`;
  const recitals = await tx<{ share_code: string }[]>`
    UPDATE recitals SET is_public = false WHERE user_id = ${userId} AND is_public RETURNING share_code`;
  await tx`
    UPDATE class_members SET status = 'left'
    WHERE user_id = ${userId} AND status IN ('active', 'pending')
      AND class_id NOT IN (SELECT id FROM classes WHERE teacher_id = ${userId})`;
  await tx`
    UPDATE ensemble_members SET status = 'left'
    WHERE user_id = ${userId} AND status IN ('active', 'pending') AND role <> 'owner'`;
  const rooms = await tx<{ session_id: string }[]>`DELETE FROM class_live_participants WHERE user_id = ${userId} RETURNING session_id`;
  await tx`UPDATE ensemble_live_participants SET status = 'left' WHERE user_id = ${userId} AND status IN ('active', 'pending')`;
  return () => {
    invalidateProfileCache(userId);
    for (const r of recitals) invalidateRecital(r.share_code);
    for (const r of rooms) bumpRoom(`class:${r.session_id}`);
  };
}
