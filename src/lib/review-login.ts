/**
 * Tài khoản cho người duyệt của App Store và Google Play: họ không nhận được mã gửi qua email.
 * Chỉ mở khi máy chủ có biến REVIEW_LOGIN_CODE. Địa chỉ này không có hộp thư, Violit không gửi gì tới đó.
 */
export const REVIEW_EMAIL = "appreview@violin.vigebit.app";
export const isReviewEmail = (email: string) => email.trim().toLowerCase() === REVIEW_EMAIL;
