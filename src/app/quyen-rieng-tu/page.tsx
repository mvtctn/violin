import type { Metadata } from "next";
import { getLang, urlLang } from "@/i18n/server";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { alternates } from "@/lib/seo";

/** Nơi nhận câu hỏi về dữ liệu. App Store và Google Play đều đòi phải có. */
const CONTACT_EMAIL = "info@vigebit.com";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  return {
    title: en ? "Privacy Policy" : "Chính sách quyền riêng tư",
    description: en
      ? "What data Violit collects on the web and in the app, why, who processes it, and how to download or delete it."
      : "Violit thu thập dữ liệu gì trên web và ứng dụng, để làm gì, ai xử lý, và cách tải về hoặc xóa dữ liệu.",
    alternates: alternates("/quyen-rieng-tu", await urlLang()),
  };
}

type Section = [title: string, items: (string | [label: string, text: string])[]];

const VI: Section[] = [
  [
    "Tóm tắt",
    [
      "Violit không bán dữ liệu của bạn và không hiện quảng cáo.",
      "Tiếng đàn chỉ được gửi lên máy chủ khi bạn chủ động lưu bản ghi âm hoặc chơi cùng người khác.",
      "Hình từ camera được xử lý ngay trên máy của bạn và không được tải lên.",
      "Bạn có thể tải dữ liệu về hoặc xóa tài khoản bất cứ lúc nào trong Hồ sơ → Dữ liệu.",
    ],
  ],
  [
    "Dữ liệu Violit lưu",
    [
      ["Tài khoản", "Email, tên hiển thị và mã người dùng, nhận được khi bạn đăng nhập bằng Google, Apple hoặc email."],
      ["Hồ sơ bạn tự điền", "Ảnh đại diện, giới thiệu, thành phố, trình độ, mục tiêu, cỡ đàn, ngôn ngữ, múi giờ, và việc bạn có dưới 16 tuổi hay không."],
      ["Quá trình học", "Bài đã học, điểm, thời gian và ghi chú luyện tập, lịch tập, huy hiệu, chứng chỉ, bản phối bạn lưu."],
      ["Bản ghi âm", "Các bản bạn chọn lưu, nộp cho lớp hoặc góp vào hòa tấu từ xa, kèm nhận xét về bản ghi."],
      ["Lớp học và hòa tấu", "Lớp bạn tham gia, bài nộp, bình luận, điểm danh và tin nhắn trong phòng trực tiếp."],
      ["Giáo viên đăng ký xác minh", "Thông tin trong đơn và tệp bằng cấp bạn gửi."],
      ["Vận hành", "Nhật ký gửi email (địa chỉ được mã hóa một chiều), địa chỉ nhận thông báo đẩy nếu bạn bật nhắc tập, và số lần thao tác để chống lạm dụng."],
    ],
  ],
  [
    "Micro và camera",
    [
      ["Micro", "Dùng để đo cao độ, nhịp và ghi âm. Việc đo diễn ra trên máy của bạn. Bản ghi chỉ được tải lên khi bạn lưu hoặc nộp. Trong phòng trực tiếp, tiếng đàn được truyền tới những người trong phòng."],
      ["Camera", "Chỉ dùng cho phần xem tư thế, xử lý trên máy, không lưu và không gửi đi."],
      "Bạn có thể tắt hai quyền này trong cài đặt của máy hoặc trình duyệt. Các phần khác vẫn dùng được.",
    ],
  ],
  [
    "Violit dùng dữ liệu để làm gì",
    [
      "Đăng nhập, lưu tiến độ và đồng bộ giữa web với ứng dụng.",
      "Chấm bài, gợi ý bài cần luyện, cấp huy hiệu và chứng chỉ.",
      "Kết nối bạn với giáo viên, lớp học và nhóm hòa tấu mà bạn tham gia.",
      "Gửi email và nhắc tập liên quan tới tài khoản của bạn.",
      "Giữ hệ thống an toàn và chống lạm dụng.",
    ],
  ],
  [
    "Ai nhìn thấy dữ liệu của bạn",
    [
      "Giáo viên và thành viên lớp hoặc nhóm hòa tấu thấy phần bạn chia sẻ ở đó.",
      "Bảng xếp hạng và hồ sơ công khai chỉ hiện khi bạn bật. Buổi biểu diễn bạn chia sẻ thì ai có đường dẫn cũng nghe được, tới khi bạn tắt.",
      "Người quản trị Violit có thể xem dữ liệu khi cần hỗ trợ, duyệt đơn giáo viên hoặc xử lý báo cáo vi phạm.",
    ],
  ],
  [
    "Dịch vụ bên ngoài",
    [
      ["Vigebit", "Đăng nhập, chạy máy chủ và lưu dữ liệu."],
      ["Google", "Đăng nhập bằng Google nếu bạn chọn. Phòng trực tiếp dùng máy chủ của Google để các máy tìm thấy nhau, nên Google nhận địa chỉ IP."],
      ["Apple", "Đăng nhập bằng Apple nếu bạn chọn. Bạn có thể giấu email thật. Khi bạn xóa tài khoản, Violit báo Apple hủy quyền đăng nhập."],
      ["Google Analytics", "Chỉ có trên web và chỉ chạy khi bạn đồng ý. Không gửi tên, email hay bản ghi âm, không dùng cho quảng cáo. Đổi lựa chọn ở “Cài đặt cookie” cuối trang."],
      ["Resend", "Gửi email."],
      ["Anthropic", "Khi bạn đồng ý dùng Giáo viên AI, Violit gửi số liệu phân tích và tên bài nhạc. Âm thanh, tên và email không được gửi."],
      ["Trình duyệt của bạn", "Nếu bật thông báo đẩy trên web, thông báo đi qua dịch vụ của hãng trình duyệt, như Google, Apple hoặc Mozilla."],
      "Các dịch vụ này có thể xử lý dữ liệu ở ngoài nước bạn sống.",
    ],
  ],
  [
    "Cookie và dữ liệu trên máy",
    [
      "Violit dùng cookie để giữ đăng nhập và nhớ ngôn ngữ. Các cài đặt như giao diện, âm lượng và máy đếm nhịp được lưu trên máy của bạn.",
      "Cookie đo lường chỉ có khi bạn đồng ý Google Analytics.",
    ],
  ],
  [
    "Trẻ em",
    [
      "Tài khoản dưới 16 tuổi luôn ẩn khỏi bảng xếp hạng và không mở được hồ sơ công khai.",
      "Cần phụ huynh đồng ý qua email thì các em mới lưu bản ghi âm, vào lớp học hoặc dùng Giáo viên AI được. Violit lưu tên phụ huynh, còn email chỉ giữ dạng mã hóa một chiều kèm vài ký tự gợi nhớ.",
      "Phụ huynh có thể rút lại đồng ý hoặc xóa tài khoản của con bằng đường dẫn trong email.",
    ],
  ],
  [
    "Lưu bao lâu và cách xóa",
    [
      "Violit giữ dữ liệu cho tới khi bạn xóa. Bạn xóa được từng bản ghi âm, hoặc xóa toàn bộ tài khoản trong Hồ sơ → Dữ liệu, trên web lẫn ứng dụng.",
      "Khi xóa tài khoản, hồ sơ, tiến độ và bản ghi âm bị xóa ngay. Bài nộp trong lớp có thể còn điểm và nhận xét nhưng không còn tên và bản ghi âm. Lớp hoặc dự án bạn tạo mà có người khác tham gia sẽ được giữ cho họ và gỡ tên bạn.",
      "Violit giữ lại một mã băm để chặn phiên đăng nhập cũ, nhật ký quản trị đã ẩn danh và nhật ký email đã mã hóa.",
      "Giáo viên cần lưu trữ hoặc chuyển lớp còn học viên trước khi xóa tài khoản.",
    ],
  ],
  [
    "Quyền của bạn",
    [
      "Bạn có thể xem, sửa, tải về và xóa dữ liệu của mình ngay trong Hồ sơ.",
      "Khi chính sách này đổi, ngày cập nhật ở đầu trang sẽ đổi theo.",
    ],
  ],
];

const EN: Section[] = [
  [
    "In short",
    [
      "Violit doesn't sell your data or show ads.",
      "Your playing is sent to our servers only when you save a recording or play with other people.",
      "The camera picture is processed on your device and never uploaded.",
      "You can download your data or delete your account at any time in Profile → Data.",
    ],
  ],
  [
    "Data we store",
    [
      ["Account", "Your email, display name and user ID, received when you sign in with Google, Apple or email."],
      ["Profile details you enter", "Picture, bio, city, skill level, goals, violin size, language, time zone, and whether you are under 16."],
      ["Learning", "Lessons, scores, practice time and notes, schedule, badges, certificates and arrangements you save."],
      ["Recordings", "The ones you choose to save, hand in to a class or add to a remote ensemble, with feedback on them."],
      ["Classes and ensembles", "Classes you join, work you hand in, comments, attendance and messages in live rooms."],
      ["Teacher verification", "The details in your application and the certificates you upload."],
      ["Running the service", "Email logs (with the address stored as a one-way hash), a push address if you turn on practice reminders, and action counts that prevent abuse."],
    ],
  ],
  [
    "Microphone and camera",
    [
      ["Microphone", "Used to measure pitch and rhythm, and to record. Measuring happens on your device. A recording is uploaded only when you save it or hand it in. In a live room, your sound is sent to the people in that room."],
      ["Camera", "Used only for the posture check. It is processed on your device, and never stored or sent."],
      "You can turn off either permission in your device or browser settings. The rest of Violit keeps working.",
    ],
  ],
  [
    "How we use data",
    [
      "To sign you in, save your progress and sync it between the web and the app.",
      "To grade your playing, suggest what to practise, and award badges and certificates.",
      "To connect you with the teachers, classes and ensembles you join.",
      "To send emails and practice reminders about your account.",
      "To keep the service safe and prevent abuse.",
    ],
  ],
  [
    "Who can see your data",
    [
      "Teachers and members of a class or ensemble see what you share there.",
      "The leaderboard and your public profile show you only if you turn them on. Anyone with the link can hear a recital you share, until you turn it off.",
      "Violit administrators may view data to give support, review teacher applications or handle reports.",
    ],
  ],
  [
    "Outside services",
    [
      ["Vigebit", "Sign-in, hosting and data storage."],
      ["Google", "Google sign-in, if you choose it. Live rooms use a Google server so devices can find each other, so Google receives your IP address."],
      ["Apple", "Sign in with Apple, if you choose it. You can hide your real email. When you delete your account, we ask Apple to revoke the sign-in."],
      ["Google Analytics", "On the web only, and only if you agree. It gets no names, emails or recordings and isn't used for ads. Change your choice under “Cookie settings” at the bottom of the page."],
      ["Resend", "Sends our emails."],
      ["Anthropic", "If you agree to use the AI Teacher, we send analysis numbers and the title of the piece. Audio, your name and your email are not sent."],
      ["Your browser maker", "If you turn on web push, notifications pass through your browser maker's service, such as Google, Apple or Mozilla."],
      "These services may process data outside the country you live in.",
    ],
  ],
  [
    "Cookies and data on your device",
    [
      "We use cookies to keep you signed in and remember your language. Settings such as theme, volume and metronome are stored on your device.",
      "Analytics cookies are set only if you agree to Google Analytics.",
    ],
  ],
  [
    "Children",
    [
      "Under-16 accounts are always hidden from the leaderboard and can't have a public profile.",
      "A parent must agree by email before a child can save recordings, join a class or use the AI Teacher. We store the parent's name, and keep their email only as a one-way hash with a few characters as a hint.",
      "Parents can withdraw consent or delete the child's account with the link in that email.",
    ],
  ],
  [
    "How long we keep data, and deleting it",
    [
      "We keep your data until you delete it. You can delete single recordings, or your whole account in Profile → Data, on the web or in the app.",
      "Deleting your account removes your profile, progress and recordings right away. Work handed in to a class may keep its grade and comments, without your name or recording. Classes or projects you created that other people have joined stay available to them, without your name.",
      "We keep a hash that blocks old sign-ins, anonymised admin logs and hashed email logs.",
      "Teachers need to archive or hand over classes with active students before deleting their account.",
    ],
  ],
  [
    "Your choices",
    [
      "You can view, correct, download and delete your data in your Profile.",
      "When this policy changes, the date at the top changes too.",
    ],
  ],
];

export default async function PrivacyPage() {
  const en = (await getLang()) === "en";
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
        <h1 className="text-3xl sm:text-4xl">{en ? "Privacy policy" : "Quyền riêng tư"}</h1>
        <p className="mt-3 text-sm text-muted">
          {en ? "For violin.vigebit.app and the Violit apps. Updated 29 December 2026." : "Áp dụng cho violin.vigebit.app và ứng dụng Violit. Cập nhật ngày 29/12/2026."}
        </p>
        {(en ? EN : VI).map(([title, items]) => (
          <section key={title} className="mt-9">
            <h2 className="text-xl">{title}</h2>
            <ul className="mt-3 space-y-3 leading-relaxed text-cream/85">
              {items.map((it) =>
                typeof it === "string" ? (
                  <li key={it}>{it}</li>
                ) : (
                  <li key={it[0]}>
                    <strong className="text-cream">{it[0]}.</strong> {it[1]}
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
        <section className="mt-9">
          <h2 className="text-xl">{en ? "Contact" : "Liên hệ"}</h2>
          <p className="mt-3 leading-relaxed text-cream/85">
            {en ? "Questions or requests about your data: " : "Câu hỏi hoặc yêu cầu về dữ liệu của bạn: "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex min-h-11 items-center text-gold underline underline-offset-4">
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
