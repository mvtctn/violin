/**
 * Văn bản nháp đồng ý của phụ huynh (tham khảo Nghị định 13/2023/NĐ-CP).
 * Chủ dự án sẽ rà soát pháp lý trước khi vận hành chính thức.
 */
export const PARENTAL_CONSENT_VERSION = "2026-12-v1";

export const PARENTAL_CONSENT_COPY = {
  vi: {
    title: "Xác nhận đồng ý của phụ huynh / người giám hộ",
    draftNotice: "Bản nháp mẫu — Vui lòng đọc kỹ trước khi xác nhận.",
    childLabel: "Tài khoản học viên",
    collectTitle: "Dữ liệu Violit thu thập",
    collectItems: [
      "Tiến độ bài học, điểm kiểm tra và số phút luyện tập.",
      "Bản ghi âm violin do chính con tự ghi và lưu.",
      "Biệt danh hoặc tên hiển thị (không bao giờ hỏi ngày sinh chính xác).",
    ],
    whoTitle: "Ai được xem dữ liệu",
    whoBody: "Chỉ chính học viên và giáo viên ĐÃ ĐƯỢC XÁC MINH của lớp mà học viên tham gia. Violit không hiển thị email của con cho bất kỳ ai.",
    neverTitle: "Những gì Violit KHÔNG làm",
    neverItems: [
      "KHÔNG mở hồ sơ công khai cho học viên dưới 16 tuổi.",
      "KHÔNG hiển thị trên bảng xếp hạng cộng đồng.",
      "KHÔNG bán dữ liệu hay hiển thị quảng cáo.",
    ],
    rightsTitle: "Quyền của phụ huynh",
    rightsBody: "Bạn có quyền xem tóm tắt tiến độ, tải toàn bộ dữ liệu (JSON), rút lại sự đồng ý hoặc yêu cầu xoá hoàn toàn tài khoản của con bất cứ lúc nào qua đường dẫn quản lý riêng.",
    grantBtn: "Tôi đồng ý",
    denyBtn: "Không đồng ý",
  },
  en: {
    title: "Parent / Guardian Consent",
    draftNotice: "Draft template — Please read carefully before confirming.",
    childLabel: "Learner account",
    collectTitle: "Data Violit collects",
    collectItems: [
      "Lesson progress, quiz scores, and practice minutes.",
      "Violin recordings explicitly recorded and saved by the learner.",
      "Display name only (we never ask for exact date of birth).",
    ],
    whoTitle: "Who can view this data",
    whoBody: "Only the learner and VERIFIED teachers of classes the learner joins. Violit never exposes the learner's email address to anyone.",
    neverTitle: "What Violit NEVER does",
    neverItems: [
      "NEVER enables a public profile for under-16 learners.",
      "NEVER lists under-16 learners on public leaderboards.",
      "NEVER sells data or shows ads.",
    ],
    rightsTitle: "Parent / guardian rights",
    rightsBody: "You may review progress, download all data (JSON), revoke consent, or permanently delete your child's account at any time via the private management link.",
    grantBtn: "I consent",
    denyBtn: "I do not consent",
  },
} as const;
