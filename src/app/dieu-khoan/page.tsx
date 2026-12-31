import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/LegalPage";
import { getLang, urlLang } from "@/i18n/server";
import { alternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  return {
    title: en ? "Terms of Use" : "Điều khoản sử dụng",
    description: en ? "The rules for using Violit on the web and in the app, including what you may share with other people." : "Quy định khi dùng Violit trên web và ứng dụng, gồm những gì được chia sẻ với người khác.",
    alternates: alternates("/dieu-khoan", await urlLang()),
  };
}

const VI: LegalSection[] = [
  ["Tài khoản", [
    "Khi tạo tài khoản hoặc đăng nhập, bạn đồng ý với các điều khoản này.",
    "Bạn chịu trách nhiệm về những gì diễn ra trong tài khoản của mình. Hãy báo cho Violit nếu thấy có người khác dùng.",
    "Người dưới 16 tuổi cần phụ huynh đồng ý trước khi lưu bản ghi âm hoặc dùng Giáo viên AI.",
  ]],
  ["Những gì bạn chia sẻ", [
    "Tên, ảnh đại diện, bản ghi âm, bình luận và tiếng đàn trong phòng trực tiếp là của bạn. Bạn cho phép Violit lưu và phát lại chúng cho những người bạn chọn chia sẻ.",
    "Chỉ chia sẻ nội dung của chính bạn hoặc nội dung bạn được phép dùng.",
  ]],
  ["Nội dung bị cấm", [
    "Violit không chấp nhận nội dung xúc phạm và người dùng lạm dụng. Cấm quấy rối, đe dọa, thù ghét, phân biệt đối xử, nội dung tình dục, bạo lực, lừa đảo, thư rác và mọi nội dung gây hại cho trẻ em.",
    "Cấm giả danh người khác, thu thập thông tin của người khác, phá hoại hoặc dò tìm lỗ hổng của hệ thống.",
  ]],
  ["Báo cáo và chặn", [
    "Bên cạnh mỗi bình luận và mỗi thành viên hòa tấu có nút Báo cáo và Chặn. Khi chặn một người, bạn không thấy bình luận của họ và hai bên không nghe nhau trong phòng trực tiếp.",
    "Violit xem các báo cáo, gỡ nội dung vi phạm và khóa tài khoản vi phạm.",
  ]],
  ["Bản nhạc và phần mềm", [
    "Các tác phẩm trong thư viện thuộc phạm vi công cộng. Một số bản chép nhạc và mẫu âm thanh dùng giấy phép Creative Commons; nguồn và giấy phép của từng bài được liệt kê ở liên kết cuối trang web.",
    "Phần mềm, giáo trình và hình ảnh của Violit thuộc về Violit. Bạn được dùng để học và dạy, không được sao chép để bán lại.",
  ]],
  ["Dịch vụ", [
    "Violit hiện miễn phí. Tính năng có thể thay đổi, tạm dừng hoặc gặp lỗi. Hãy tải về và giữ một bản những gì quan trọng với bạn.",
    "Kết quả chấm điểm và nhận xét của Giáo viên AI chỉ để tham khảo, không thay cho giáo viên.",
    "Hãy nghỉ khi thấy đau tay, vai hoặc cổ. Violit không đưa ra lời khuyên y tế.",
  ]],
  ["Ngừng sử dụng", [
    "Bạn có thể xóa tài khoản bất cứ lúc nào trong Hồ sơ → Dữ liệu.",
    "Violit có thể khóa tài khoản vi phạm các điều khoản này.",
    "Khi điều khoản đổi, ngày cập nhật ở đầu trang sẽ đổi theo.",
  ]],
];

const EN: LegalSection[] = [
  ["Your account", [
    "By creating an account or signing in, you agree to these terms.",
    "You are responsible for what happens in your account. Tell us if you think someone else is using it.",
    "Under-16s need a parent's consent before they can save recordings or use the AI Teacher.",
  ]],
  ["What you share", [
    "Your name, picture, recordings, comments and playing in live rooms belong to you. You allow Violit to store them and play them to the people you choose to share with.",
    "Share only what is yours, or what you have permission to use.",
  ]],
  ["What is not allowed", [
    "There is no tolerance for objectionable content or abusive users. Harassment, threats, hate, discrimination, sexual content, violence, scams, spam and anything that harms children are forbidden.",
    "Do not impersonate others, collect other people's information, or attack or probe the service.",
  ]],
  ["Reporting and blocking", [
    "Every comment and ensemble member has Report and Block buttons next to it. When you block someone, you no longer see their comments, and you cannot hear each other in live rooms.",
    "We review reports, remove content that breaks these rules and suspend the accounts responsible.",
  ]],
  ["Music and software", [
    "The works in the library are in the public domain. Some transcriptions and sound samples are under Creative Commons licences; the source and licence of each piece are linked at the bottom of the website.",
    "Violit's software, lessons and pictures belong to Violit. You may use them to learn and teach, but not copy them for sale.",
  ]],
  ["The service", [
    "Violit is free today. Features may change, pause or fail. Download and keep a copy of anything that matters to you.",
    "Scores and AI Teacher feedback are a guide only and do not replace a teacher.",
    "Stop and rest if your hand, shoulder or neck hurts. Violit does not give medical advice.",
  ]],
  ["Leaving Violit", [
    "You can delete your account at any time in Profile → Data.",
    "We may suspend accounts that break these terms.",
    "When these terms change, the date at the top changes too.",
  ]],
];

export default async function TermsPage() {
  const en = (await getLang()) === "en";
  return (
    <LegalPage
      title={en ? "Terms of use" : "Điều khoản sử dụng"}
      note={en ? "For violin.vigebit.app and the Violit apps. Updated 31 December 2026." : "Áp dụng cho violin.vigebit.app và ứng dụng Violit. Cập nhật ngày 31/12/2026."}
      sections={en ? EN : VI}
      contact={en ? ["Contact", "Questions, or something to report:"] : ["Liên hệ", "Câu hỏi hoặc báo cáo vi phạm:"]}
    />
  );
}
