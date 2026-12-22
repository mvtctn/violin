import "server-only";
import { escapeHtml } from "./escape-html";
import { SITE_URL } from "./seo";
import type { MailMessage } from "./mailer";

function wrapLayout(opts: { title: string; bodyHtml: string; ctaLabel?: string; ctaUrl?: string; footerNote: string; unsubscribe?: { url: string; label: string } }): string {
  const cta =
    opts.ctaLabel && opts.ctaUrl
      ? `<p style="margin:24px 0 0"><a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;background:#CFA55B;color:#171020;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px;font-size:14px">${escapeHtml(opts.ctaLabel)}</a></p>`
      : "";
  return `<!doctype html>
<html lang="vi">
<body style="margin:0;padding:0;background:#171020;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F6EDDF">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px">
    <div style="background:#2A1B37;border:1px solid rgba(255,255,255,0.1);border-radius:20px;padding:28px">
      <div style="font-size:18px;font-weight:800;color:#CFA55B;letter-spacing:0.04em;margin-bottom:16px">Violit</div>
      <h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;color:#F6EDDF">${escapeHtml(opts.title)}</h1>
      <div style="font-size:14px;line-height:1.65;color:#E8DCC8">${opts.bodyHtml}</div>
      ${cta}
    </div>
    <p style="margin:16px 4px 0;font-size:11px;line-height:1.5;color:#9F8FB2;text-align:center">${escapeHtml(opts.footerNote)}${opts.unsubscribe ? ` <a href="${escapeHtml(opts.unsubscribe.url)}" style="color:#CFA55B">${escapeHtml(opts.unsubscribe.label)}</a>` : ""}</p>
  </div>
</body>
</html>`;
}

export function buildWelcomeEmail(opts: { to: string; name: string | null; en: boolean }): MailMessage {
  const who = opts.name?.trim() || (opts.en ? "violinist" : "bạn");
  const url = `${SITE_URL}/learn`;
  if (opts.en) {
    const title = "Welcome to Violit!";
    return {
      to: opts.to,
      subject: "Welcome to Violit — start learning violin free",
      text: `Hi ${who},\n\nWelcome to Violit! Every learner feature is free right now: 8-level curriculum, real-sample play-along, AudioWorklet tuner, intonation drone, classes, and remote ensemble.\n\nStart here: ${url}`,
      html: wrapLayout({
        title,
        bodyHtml: `<p>Hi <strong>${escapeHtml(who)}</strong>,</p><p>Welcome to Violit! All learner features are currently free: 8-level curriculum, real-sample ensemble play-along, YIN tuner, intonation drone, practice studio, and remote ensemble.</p>`,
        ctaLabel: "Open Curriculum",
        ctaUrl: url,
        footerNote: "You received this email because you just created a Violit account.",
      }),
    };
  }
  const title = "Chào mừng bạn đến với Violit!";
  return {
    to: opts.to,
    subject: "Chào mừng bạn đến với Violit — học violin miễn phí",
    text: `Chào ${who},\n\nChào mừng bạn gia nhập Violit! Toàn bộ tính năng học tập hiện đang mở miễn phí 100%: giáo trình 8 cấp độ, hòa tấu mẫu thật, tuner AudioWorklet YIN, drone cao độ, phòng luyện tập và hòa tấu từ xa.\n\nBắt đầu ngay: ${url}`,
    html: wrapLayout({
      title,
      bodyHtml: `<p>Chào <strong>${escapeHtml(who)}</strong>,</p><p>Chào mừng bạn gia nhập Violit! Toàn bộ tính năng học tập hiện đang mở <strong>miễn phí 100%</strong>: giáo trình 8 cấp độ, hòa tấu mẫu thật, tuner YIN, drone cao độ, phòng luyện tập và hòa tấu từ xa.</p>`,
      ctaLabel: "Bắt đầu học ngay",
      ctaUrl: url,
      footerNote: "Bạn nhận email này vì vừa đăng ký tài khoản trên Violit.",
    }),
  };
}

/** Thông báo chung do quản trị viên gửi. Luôn kèm cách từ chối nhận. */
export function buildAnnouncementEmail(opts: { to: string; name: string | null; title: string; body: string; unsubscribe: string; en: boolean }): MailMessage {
  const { en } = opts;
  const who = opts.name?.trim() || (en ? "there" : "bạn");
  const hello = en ? "Hi" : "Chào";
  const label = en ? "Unsubscribe" : "Ngừng nhận email này";
  const url = `${SITE_URL}/dashboard`;
  return {
    to: opts.to,
    subject: opts.title,
    text: `${hello} ${who},\n\n${opts.body}\n\n${url}\n\n${label}: ${opts.unsubscribe}`,
    html: wrapLayout({
      title: opts.title,
      bodyHtml: `<p>${hello} <strong>${escapeHtml(who)}</strong>,</p><p>${escapeHtml(opts.body).replaceAll("\n", "<br>")}</p>`,
      ctaLabel: en ? "Open Violit" : "Mở Violit",
      ctaUrl: url,
      footerNote: en ? "You received this because you have a Violit account." : "Bạn nhận email này vì có tài khoản Violit.",
      unsubscribe: { url: opts.unsubscribe, label },
    }),
    headers: { "List-Unsubscribe": `<${opts.unsubscribe}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

export function buildTeacherDecisionEmail(opts: {
  to: string;
  name: string | null;
  decision: "approved" | "needs_info" | "rejected" | "revoked" | "suspended";
  note: string | null;
  en: boolean;
}): MailMessage {
  const who = opts.name?.trim() || (opts.en ? "teacher" : "bạn");
  const isApproved = opts.decision === "approved";
  const ctaUrl = `${SITE_URL}${isApproved ? "/teach" : "/teach/apply"}`;

  if (opts.en) {
    const subjectMap = {
      approved: "Violit — Your teacher application is approved!",
      needs_info: "Violit — More information needed for your teacher application",
      rejected: "Violit — Teacher application update",
      revoked: "Violit — Teaching access revoked",
      suspended: "Violit — Teaching access suspended",
    };
    const msgMap = {
      approved: "Congratulations! Your teacher profile has been approved. You can now open classes and review student submissions in /teach.",
      needs_info: "We reviewed your teacher application and need a bit more information before approving it.",
      rejected: "Thank you for applying to teach on Violit. Unfortunately, we cannot approve your application at this time.",
      revoked: "Your teaching access on Violit has been revoked by an administrator.",
      suspended: "Your teaching access on Violit has been temporarily suspended by an administrator.",
    };
    const noteHtml = opts.note ? `<p style="margin-top:12px;padding:12px;background:#171020;border-radius:12px"><strong>Admin note:</strong> ${escapeHtml(opts.note)}</p>` : "";
    return {
      to: opts.to,
      subject: subjectMap[opts.decision],
      text: `Hi ${who},\n\n${msgMap[opts.decision]}${opts.note ? `\n\nNote: ${opts.note}` : ""}\n\nOpen: ${ctaUrl}`,
      html: wrapLayout({
        title: subjectMap[opts.decision].replace("Violit — ", ""),
        bodyHtml: `<p>Hi <strong>${escapeHtml(who)}</strong>,</p><p>${escapeHtml(msgMap[opts.decision])}</p>${noteHtml}`,
        ctaLabel: isApproved ? "Open Teaching Workspace" : "View Application",
        ctaUrl,
        footerNote: "Violit Teacher Review Team",
      }),
    };
  }

  const subjectMap = {
    approved: "Violit — Hồ sơ giáo viên của bạn đã được duyệt!",
    needs_info: "Violit — Hồ sơ giáo viên cần bổ sung thông tin",
    rejected: "Violit — Cập nhật kết quả duyệt hồ sơ giáo viên",
    revoked: "Violit — Quyền giáo viên đã bị thu hồi",
    suspended: "Violit — Quyền giáo viên đang tạm dừng",
  };
  const msgMap = {
    approved: "Chúc mừng! Hồ sơ giáo viên của bạn đã được quản trị viên duyệt. Bạn đã có thể mở lớp học và chấm bài cho học viên tại /teach.",
    needs_info: "Quản trị viên đã xem hồ sơ giáo viên của bạn và cần bổ sung thêm thông tin trước khi duyệt.",
    rejected: "Cảm ơn bạn đã đăng ký làm giáo viên trên Violit. Rất tiếc hồ sơ của bạn chưa được duyệt ở thời điểm hiện tại.",
    revoked: "Quyền giáo viên của bạn trên Violit đã được quản trị viên thu hồi.",
    suspended: "Quyền giáo viên của bạn trên Violit đang được quản trị viên tạm dừng.",
  };
  const noteHtml = opts.note ? `<p style="margin-top:12px;padding:12px;background:#171020;border-radius:12px"><strong>Ghi chú từ quản trị viên:</strong> ${escapeHtml(opts.note)}</p>` : "";
  return {
    to: opts.to,
    subject: subjectMap[opts.decision],
    text: `Chào ${who},\n\n${msgMap[opts.decision]}${opts.note ? `\n\nGhi chú: ${opts.note}` : ""}\n\nTruy cập: ${ctaUrl}`,
    html: wrapLayout({
      title: subjectMap[opts.decision].replace("Violit — ", ""),
      bodyHtml: `<p>Chào <strong>${escapeHtml(who)}</strong>,</p><p>${escapeHtml(msgMap[opts.decision])}</p>${noteHtml}`,
      ctaLabel: isApproved ? "Mở khu Dạy học" : "Xem hồ sơ",
      ctaUrl,
      footerNote: "Đội ngũ duyệt giáo viên Violit",
    }),
  };
}

export function buildSubmissionEmail(opts: {
  to: string;
  teacherName: string | null;
  studentName: string;
  assignmentTitle: string;
  classId: string;
  attemptCount: number;
  en: boolean;
}): MailMessage {
  const url = `${SITE_URL}/teach/${opts.classId}`;
  const who = opts.teacherName?.trim() || (opts.en ? "teacher" : "thầy/cô");
  if (opts.en) {
    return {
      to: opts.to,
      subject: `New submission: ${opts.assignmentTitle}`,
      text: `Hi ${who},\n\n${opts.studentName} just submitted attempt #${opts.attemptCount} for "${opts.assignmentTitle}".\n\nReview: ${url}`,
      html: wrapLayout({
        title: "New student submission",
        bodyHtml: `<p>Hi <strong>${escapeHtml(who)}</strong>,</p><p><strong>${escapeHtml(opts.studentName)}</strong> just submitted attempt #${opts.attemptCount} for <strong>${escapeHtml(opts.assignmentTitle)}</strong>.</p>`,
        ctaLabel: "Review Submission",
        ctaUrl: url,
        footerNote: "Violit Class Notification",
      }),
    };
  }
  return {
    to: opts.to,
    subject: `Bài nộp mới: ${opts.assignmentTitle}`,
    text: `Chào ${who},\n\nHọc viên ${opts.studentName} vừa nộp bài (lần #${opts.attemptCount}) cho bài tập "${opts.assignmentTitle}".\n\nXem và chấm bài: ${url}`,
    html: wrapLayout({
      title: "Có bài nộp mới trong lớp",
      bodyHtml: `<p>Chào <strong>${escapeHtml(who)}</strong>,</p><p>Học viên <strong>${escapeHtml(opts.studentName)}</strong> vừa nộp bài (lần #${opts.attemptCount}) cho bài tập <strong>${escapeHtml(opts.assignmentTitle)}</strong>.</p>`,
      ctaLabel: "Xem và chấm bài",
      ctaUrl: url,
      footerNote: "Thông báo lớp học Violit",
    }),
  };
}

export function buildCommentEmail(opts: {
  to: string;
  recipientName: string | null;
  authorName: string;
  assignmentTitle: string;
  body: string;
  classId: string;
  isRecipientTeacher: boolean;
  en: boolean;
}): MailMessage {
  const url = `${SITE_URL}/${opts.isRecipientTeacher ? "teach" : "classes"}/${opts.classId}`;
  const snippet = opts.body.slice(0, 240);
  const who = opts.recipientName?.trim() || (opts.en ? "there" : "bạn");
  if (opts.en) {
    return {
      to: opts.to,
      subject: `New comment on "${opts.assignmentTitle}"`,
      text: `Hi ${who},\n\n${opts.authorName} commented on "${opts.assignmentTitle}":\n"${snippet}"\n\nView: ${url}`,
      html: wrapLayout({
        title: "New comment on submission",
        bodyHtml: `<p>Hi <strong>${escapeHtml(who)}</strong>,</p><p><strong>${escapeHtml(opts.authorName)}</strong> commented on <strong>${escapeHtml(opts.assignmentTitle)}</strong>:</p><blockquote style="margin:12px 0;padding:12px 14px;border-left:3px solid #CFA55B;background:#171020;border-radius:8px">${escapeHtml(snippet)}</blockquote>`,
        ctaLabel: "Open Class",
        ctaUrl: url,
        footerNote: "Violit Class Notification",
      }),
    };
  }
  return {
    to: opts.to,
    subject: `Nhận xét mới: ${opts.assignmentTitle}`,
    text: `Chào ${who},\n\n${opts.authorName} vừa để lại nhận xét cho bài "${opts.assignmentTitle}":\n"${snippet}"\n\nXem chi tiết: ${url}`,
    html: wrapLayout({
      title: "Nhận xét mới trên bài nộp",
      bodyHtml: `<p>Chào <strong>${escapeHtml(who)}</strong>,</p><p><strong>${escapeHtml(opts.authorName)}</strong> vừa để lại nhận xét cho bài <strong>${escapeHtml(opts.assignmentTitle)}</strong>:</p><blockquote style="margin:12px 0;padding:12px 14px;border-left:3px solid #CFA55B;background:#171020;border-radius:8px">${escapeHtml(snippet)}</blockquote>`,
      ctaLabel: "Mở lớp học",
      ctaUrl: url,
      footerNote: "Thông báo lớp học Violit",
    }),
  };
}

export function buildPracticeReminderEmail(opts: {
  to: string;
  name: string | null;
  minutes: number;
  focus: string;
  en: boolean;
}): MailMessage {
  const url = `${SITE_URL}/practice`;
  const who = opts.name?.trim() || (opts.en ? "violinist" : "bạn");
  if (opts.en) {
    return {
      to: opts.to,
      subject: `Time to practice violin (${opts.minutes} min)`,
      text: `Hi ${who},\n\nYour ${opts.minutes}-minute practice session starts in 10 minutes${opts.focus ? `: ${opts.focus}` : ""}.\n\nOpen Practice Studio: ${url}`,
      html: wrapLayout({
        title: "Time to practice violin!",
        bodyHtml: `<p>Hi <strong>${escapeHtml(who)}</strong>,</p><p>Your <strong>${opts.minutes}-minute</strong> practice session starts in 10 minutes${opts.focus ? ` — focus: <strong>${escapeHtml(opts.focus)}</strong>` : ""}.</p>`,
        ctaLabel: "Open Practice Studio",
        ctaUrl: url,
        footerNote: "You can turn off practice reminders anytime in Profile.",
      }),
    };
  }
  return {
    to: opts.to,
    subject: `Sắp đến giờ tập violin (${opts.minutes} phút)`,
    text: `Chào ${who},\n\nCòn 10 phút nữa tới buổi tập ${opts.minutes} phút${opts.focus ? `: ${opts.focus}` : ""}.\n\nMở phòng luyện tập: ${url}`,
    html: wrapLayout({
      title: "Sắp đến giờ tập violin!",
      bodyHtml: `<p>Chào <strong>${escapeHtml(who)}</strong>,</p><p>Còn 10 phút nữa tới buổi tập <strong>${opts.minutes} phút</strong>${opts.focus ? ` — trọng tâm: <strong>${escapeHtml(opts.focus)}</strong>` : ""}.</p>`,
      ctaLabel: "Mở phòng luyện tập",
      ctaUrl: url,
      footerNote: "Bạn có thể tắt nhắc lịch tập bất cứ lúc nào trong trang Hồ sơ.",
    }),
  };
}

export function buildReengagementEmail(opts: { to: string; name: string | null; en: boolean }): MailMessage {
  const url = `${SITE_URL}/learn`;
  const who = opts.name?.trim() || (opts.en ? "violinist" : "bạn");
  if (opts.en) {
    return {
      to: opts.to,
      subject: "Your violin is waiting — 5 minutes today?",
      text: `Hi ${who},\n\nEven 5 minutes of open-string bowing keeps your ear and bow arm sharp. Pick up right where you left off.\n\nContinue learning: ${url}`,
      html: wrapLayout({
        title: "Just 5 minutes today?",
        bodyHtml: `<p>Hi <strong>${escapeHtml(who)}</strong>,</p><p>Even 5 minutes of open-string bowing keeps your ear and bow arm sharp. Pick up right where you left off on Violit.</p>`,
        ctaLabel: "Resume Practice",
        ctaUrl: url,
        footerNote: "You can turn off reminder emails anytime in your Profile settings.",
      }),
    };
  }
  return {
    to: opts.to,
    subject: "Cây đàn vẫn đang chờ bạn — 5 phút hôm nay nhé?",
    text: `Chào ${who},\n\nChỉ 5 phút kéo dây buông mỗi ngày cũng giúp giữ cảm giác vĩ và tai nghe cao độ. Quay lại tiếp tục bài học của bạn ngay nhé.\n\nTiếp tục học: ${url}`,
    html: wrapLayout({
      title: "Chỉ 5 phút hôm nay nhé?",
      bodyHtml: `<p>Chào <strong>${escapeHtml(who)}</strong>,</p><p>Chỉ 5 phút kéo dây buông mỗi ngày cũng giúp giữ cảm giác vĩ và tai nghe cao độ rất tốt. Quay lại tiếp tục bài học trên Violit ngay nhé!</p>`,
      ctaLabel: "Tiếp tục học",
      ctaUrl: url,
      footerNote: "Bạn có thể tắt email nhắc nhở bất cứ lúc nào trong trang Hồ sơ.",
    }),
  };
}

export function buildWeeklySummaryEmail(opts: {
  to: string;
  name: string | null;
  minutes7d: number;
  streak: number;
  lessonsDone: number;
  en: boolean;
}): MailMessage {
  const url = `${SITE_URL}/dashboard`;
  const who = opts.name?.trim() || (opts.en ? "violinist" : "bạn");
  if (opts.en) {
    return {
      to: opts.to,
      subject: `Your Violit weekly summary: ${opts.minutes7d} min practiced`,
      text: `Hi ${who},\n\nThis week on Violit:\n- Practice time: ${opts.minutes7d} min\n- Current streak: ${opts.streak} days\n- Completed lessons: ${opts.lessonsDone}\n\nKeep it going: ${url}`,
      html: wrapLayout({
        title: "Your Weekly Practice Summary",
        bodyHtml: `<p>Hi <strong>${escapeHtml(who)}</strong>,</p><ul style="padding-left:18px;margin:12px 0"><li>Practice this week: <strong>${opts.minutes7d} min</strong></li><li>Current streak: <strong>${opts.streak} days</strong></li><li>Total completed lessons: <strong>${opts.lessonsDone}</strong></li></ul>`,
        ctaLabel: "Open Dashboard",
        ctaUrl: url,
        footerNote: "Violit Weekly Digest — turn off anytime in Profile.",
      }),
    };
  }
  return {
    to: opts.to,
    subject: `Tổng kết tuần Violit: ${opts.minutes7d} phút luyện tập`,
    text: `Chào ${who},\n\nThành tích tuần qua của bạn trên Violit:\n- Thời gian tập 7 ngày: ${opts.minutes7d} phút\n- Chuỗi ngày hiện tại: ${opts.streak} ngày\n- Tổng số bài đã hoàn thành: ${opts.lessonsDone} bài\n\nXem chi tiết: ${url}`,
    html: wrapLayout({
      title: "Tổng kết luyện tập tuần qua",
      bodyHtml: `<p>Chào <strong>${escapeHtml(who)}</strong>,</p><ul style="padding-left:18px;margin:12px 0"><li>Thời gian tập 7 ngày qua: <strong>${opts.minutes7d} phút</strong></li><li>Chuỗi ngày hiện tại: <strong>${opts.streak} ngày</strong></li><li>Tổng số bài đã xong: <strong>${opts.lessonsDone} bài</strong></li></ul>`,
      ctaLabel: "Xem bảng điều khiển",
      ctaUrl: url,
      footerNote: "Tổng kết Chủ nhật từ Violit — có thể tắt bất cứ lúc nào trong Hồ sơ.",
    }),
  };
}
