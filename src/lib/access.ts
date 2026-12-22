import "server-only";
import { isFeatureOn, type FlagKey } from "./flags";
import type { Profile } from "./progress";

export type AccessProfile = Pick<Profile, "user_id" | "role" | "teacher_status" | "admin_role" | "is_admin" | "suspended_at">;

/** Quản trị viên vẫn vào được khi bảo trì, để còn kiểm tra và tắt chế độ này. */
export function isStaffAdmin(p: AccessProfile): boolean {
  return !p.suspended_at && (p.admin_role !== null || p.is_admin);
}

/** Công tắc tính năng áp dụng cho cả quản trị viên, để họ thấy đúng những gì người dùng thấy. */
export function featureOnFor(key: FlagKey, p: AccessProfile): Promise<boolean> {
  return isFeatureOn(key, {
    id: p.user_id,
    role: p.teacher_status === "approved" ? "teacher" : p.role,
    verified: p.teacher_status === "approved",
  });
}

/**
 * Công tắc tương ứng với từng nhóm API, áp dụng ngay trong `guard`.
 * Không có ở đây vì cần xử lý riêng trong route: `recitals` (tắt rồi vẫn phải gỡ công khai được),
 * `teach/apply` (vẫn phải xem và rút đơn được), `signups` (xem `ensureProfile`).
 */
const API_FEATURES: { prefix: string; key: FlagKey; writeOnly?: boolean }[] = [
  { prefix: "/api/ai/", key: "ai_feedback", writeOnly: true },
  { prefix: "/api/remote-ensemble", key: "remote_ensemble" },
  { prefix: "/api/classes", key: "classes" },
  { prefix: "/api/teach/classes", key: "classes" },
  { prefix: "/api/teach/overview", key: "classes" },
  { prefix: "/api/certificates", key: "certificates" },
];

export function apiFeature(pathname: string, method: string): FlagKey | null {
  const hit = API_FEATURES.find((f) => pathname.startsWith(f.prefix));
  if (!hit || (hit.writeOnly && method === "GET")) return null;
  return hit.key;
}
