import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/LegalPage";
import { getLang, urlLang } from "@/i18n/server";
import { alternates } from "@/lib/seo";

/** Google Play đòi một đường dẫn web nói rõ cách xóa tài khoản, dùng được cả khi đã gỡ ứng dụng. */
export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  return {
    title: en ? "Delete your Violit account" : "Xóa tài khoản Violit",
    description: en ? "How to delete your Violit account and data, and what is removed or kept." : "Cách xóa tài khoản và dữ liệu Violit, những gì bị xóa và những gì được giữ lại.",
    alternates: alternates("/xoa-tai-khoan", await urlLang()),
  };
}

const VI: LegalSection[] = [
  ["Tự xóa trong ứng dụng hoặc trên web", [
    ["Bước 1", "Đăng nhập Violit, trong ứng dụng hoặc tại violin.vigebit.app."],
    ["Bước 2", "Mở Hồ sơ → Dữ liệu. Trong ứng dụng, Hồ sơ nằm ở tab Thêm."],
    ["Bước 3", "Gõ DELETE rồi bấm nút xóa tài khoản. Tài khoản bị xóa ngay và không khôi phục được."],
  ]],
  ["Không đăng nhập được", [
    "Gửi email từ địa chỉ bạn đã dùng để đăng ký, với tiêu đề “Xóa tài khoản Violit”. Violit có thể hỏi thêm để chắc chắn tài khoản là của bạn.",
  ]],
  ["Dữ liệu bị xóa", [
    "Hồ sơ, email, tiến độ học, lịch tập, huy hiệu, chứng chỉ, bản phối, bản ghi âm và bình luận của bạn.",
    "Nếu bạn đăng nhập bằng Apple, Violit cũng báo Apple hủy quyền đăng nhập.",
  ]],
  ["Dữ liệu được giữ lại", [
    "Bài nộp trong lớp có thể còn điểm và nhận xét, không còn tên và bản ghi âm. Lớp hoặc dự án có người khác tham gia được giữ cho họ và gỡ tên bạn.",
    "Một mã băm để chặn phiên đăng nhập cũ, nhật ký quản trị đã ẩn danh và nhật ký email đã mã hóa. Các dữ liệu này không cho biết bạn là ai.",
  ]],
  ["Chỉ xóa một phần dữ liệu", ["Bạn xóa được từng bản ghi âm và sửa hồ sơ mà không cần xóa tài khoản."]],
];

const EN: LegalSection[] = [
  ["Delete it yourself, in the app or on the web", [
    ["Step 1", "Sign in to Violit, in the app or at violin.vigebit.app."],
    ["Step 2", "Open Profile → Data. In the app, Profile is under the More tab."],
    ["Step 3", "Type DELETE and press the delete button. Your account is removed right away and cannot be restored."],
  ]],
  ["If you can't sign in", [
    "Email us from the address you signed up with, with the subject “Delete my Violit account”. We may ask a question to make sure the account is yours.",
  ]],
  ["What is deleted", [
    "Your profile, email, learning progress, schedule, badges, certificates, arrangements, recordings and comments.",
    "If you signed in with Apple, we also ask Apple to revoke the sign-in.",
  ]],
  ["What is kept", [
    "Work handed in to a class may keep its grade and comments, without your name or recording. Classes or projects that other people have joined stay available to them, without your name.",
    "A hash that blocks old sign-ins, anonymised admin logs and hashed email logs. None of these show who you are.",
  ]],
  ["Deleting only some data", ["You can delete single recordings and edit your profile without deleting your account."]],
];

export default async function DeleteAccountPage() {
  const en = (await getLang()) === "en";
  return (
    <LegalPage
      title={en ? "Delete your Violit account" : "Xóa tài khoản Violit"}
      note={en ? "For the Violit apps and violin.vigebit.app." : "Áp dụng cho ứng dụng Violit và violin.vigebit.app."}
      sections={en ? EN : VI}
      contact={en ? ["Contact", "Requests about your account or data:"] : ["Liên hệ", "Yêu cầu về tài khoản hoặc dữ liệu:"]}
    />
  );
}
