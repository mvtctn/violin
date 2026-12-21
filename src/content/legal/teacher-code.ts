/**
 * Quy tắc ứng xử giáo viên Violit (bản nháp — chủ dự án sẽ rà soát với luật sư).
 */
export const TEACHER_CODE_VERSION = "2026-12-v1";

export const TEACHER_CODE = {
  vi: {
    title: "Quy tắc ứng xử dành cho Giáo viên Violit",
    draftNote: "Bản nháp — cần rà soát pháp lý trước khi vận hành chính thức.",
    items: [
      "Khai báo trung thực quá trình học tập, bằng cấp, chứng chỉ và kinh nghiệm giảng dạy.",
      "Tôn trọng, kiên nhẫn và khích lệ học viên; không xúc phạm, phân biệt đối xử hay gây áp lực tiêu cực.",
      "An toàn cho học viên dưới 16 tuổi: CHỈ liên lạc qua công cụ trong Violit; KHÔNG xin số điện thoại, địa chỉ, mạng xã hội hay thông tin cá nhân của học viên; KHÔNG hẹn gặp riêng khi chưa có sự đồng ý của phụ huynh.",
      "Không quảng bá dịch vụ ngoài, không thu phí ngoài phạm vi Violit khi chưa có thoả thuận rõ ràng với học viên/phụ huynh.",
      "Bảo mật dữ liệu học tập và bản ghi âm của học viên; không chia sẻ ra ngoài lớp học.",
    ],
  },
  en: {
    title: "Violit Teacher Code of Conduct",
    draftNote: "Draft template — pending legal review before official launch.",
    items: [
      "Provide truthful information about your education, degrees, certificates, and teaching experience.",
      "Treat every learner with respect, patience, and encouragement; never harass or demean students.",
      "Under-16 learner safety: communicate ONLY inside Violit; NEVER ask for personal phone numbers, addresses, social accounts, or private info; NEVER arrange private meetings without guardian consent.",
      "Do not spam external solicitations or collect unapproved fees inside Violit.",
      "Keep student progress data and audio recordings confidential within the class.",
    ],
  },
} as const;
