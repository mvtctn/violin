import "server-only";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export function isMailerConfigured(): boolean {
  return Boolean(process.env.MAIL_PROVIDER && process.env.MAIL_API_KEY && process.env.MAIL_FROM);
}

/** Gửi email giao dịch có thể thay đổi nhà cung cấp qua MAIL_PROVIDER / MAIL_API_KEY / MAIL_FROM. */
export async function sendMail(msg: MailMessage): Promise<{ sent: boolean; mode: "provider" | "console" | "disabled" }> {
  const provider = (process.env.MAIL_PROVIDER ?? "").toLowerCase();
  const apiKey = process.env.MAIL_API_KEY ?? "";
  const from = process.env.MAIL_FROM ?? "";

  if (!provider || !apiKey || !from) {
    if (process.env.NODE_ENV !== "production") {
      console.info("[DEV MAILER]", { to: msg.to, subject: msg.subject, text: msg.text });
      return { sent: true, mode: "console" };
    }
    return { sent: false, mode: "disabled" };
  }

  try {
    if (provider === "resend") {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, text: msg.text, html: msg.html }),
      });
      return { sent: resp.ok, mode: "provider" };
    }
    if (provider === "postmark") {
      const resp = await fetch("https://api.postmarkapp.com/email", {
        method: "POST",
        headers: {
          "X-Postmark-Server-Token": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ From: from, To: msg.to, Subject: msg.subject, TextBody: msg.text, HtmlBody: msg.html }),
      });
      return { sent: resp.ok, mode: "provider" };
    }
    return { sent: false, mode: "disabled" };
  } catch {
    return { sent: false, mode: "provider" };
  }
}
