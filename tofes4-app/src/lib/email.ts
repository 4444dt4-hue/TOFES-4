import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { smtpConfig } from "./config";

/** Sends email through SMTP (e.g. Gmail with an app password). */

let transporter: Transporter | null = null;
let transporterKey = "";

function getTransporter(): Transporter {
  const c = smtpConfig();
  const key = `${c.host}:${c.port}:${c.user}`;
  if (!transporter || transporterKey !== key) {
    transporter = nodemailer.createTransport({
      host: c.host,
      port: c.port,
      secure: c.port === 465,
      auth: { user: c.user, pass: c.pass },
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 30_000,
    });
    transporterKey = key;
  }
  return transporter;
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html?: string;
  senderName: string;
  attachments?: { filename: string; content: Buffer; contentType?: string }[];
}

export async function sendEmail(mail: OutgoingEmail): Promise<string> {
  const c = smtpConfig();
  const info = await getTransporter().sendMail({
    from: { name: mail.senderName, address: c.from },
    replyTo: c.from,
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    attachments: mail.attachments,
  });
  return info.messageId ?? "";
}

export function explainEmailError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/Invalid login|Username and Password not accepted|535/i.test(message)) {
    return `ההתחברות לשרת המייל נכשלה - בדקו את SMTP_USER ואת סיסמת האפליקציה (SMTP_PASS). (${message})`;
  }
  return message;
}
