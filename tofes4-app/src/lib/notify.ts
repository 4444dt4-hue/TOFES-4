import "server-only";
import { appUrl, isSmtpConfigured } from "./config";
import { getSettings, listFilesAwaitingReview, listOverdue, listUnassignedFiles } from "./data";
import { sendEmail } from "./email";
import { isolate } from "./messages";
import { daysSince } from "./progress";

/** Emails to the app owner. All best-effort: failures are logged, never thrown. */

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function wrapHtml(title: string, lines: string[], link: string, linkText: string): string {
  return `<!doctype html><html lang="he" dir="rtl"><body style="margin:0;padding:24px;background:#f4f6f6">
<div dir="rtl" style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;text-align:right">
<h2 style="margin:0 0 16px;font-size:18px">${escapeHtml(title)}</h2>
${lines.map((l) => `<p style="margin:0 0 8px">${escapeHtml(l)}</p>`).join("\n")}
<p style="margin:20px 0 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#0f766e;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold">${escapeHtml(linkText)}</a></p>
</div></body></html>`;
}

export async function notifyOwnerFileReceived(input: {
  role: string;
  consultantName: string;
  projectName: string;
  fileName: string;
  via: string;
  path: string;
}): Promise<void> {
  try {
    if (!isSmtpConfigured()) return;
    const settings = await getSettings();
    if (!settings.ownerEmail) return;
    const who = input.consultantName ? `${input.role} (${input.consultantName})` : input.role;
    const title = `התקבל טופס חתום: ${who}`;
    const lines = [`פרויקט: ${input.projectName}`, `קובץ: ${isolate(input.fileName)}`, `התקבל ${input.via}.`];
    await sendEmail({
      to: settings.ownerEmail,
      subject: `${title} – ${input.projectName}`,
      text: [...lines, "", `לבדיקה ואישור: ${appUrl()}${input.path}`].join("\n"),
      html: wrapHtml(title, lines, `${appUrl()}${input.path}`, "לבדיקה ואישור"),
      senderName: settings.senderName,
    });
  } catch (err) {
    console.error("[notify] file received email failed", err);
  }
}

export async function notifyOwnerUnassignedFile(input: { fileName: string; sender: string; via: string }): Promise<void> {
  try {
    if (!isSmtpConfigured()) return;
    const settings = await getSettings();
    if (!settings.ownerEmail) return;
    const title = "התקבל קובץ שלא שויך ליועץ";
    const lines = [`קובץ: ${isolate(input.fileName)}`, `מאת: ${isolate(input.sender)}`, `התקבל ${input.via}.`];
    await sendEmail({
      to: settings.ownerEmail,
      subject: title,
      text: [...lines, "", `לשיוך: ${appUrl()}/inbox`].join("\n"),
      html: wrapHtml(title, lines, `${appUrl()}/inbox`, "לשיוך הקובץ"),
      senderName: settings.senderName,
    });
  } catch (err) {
    console.error("[notify] unassigned file email failed", err);
  }
}

/** Morning summary: forms not received yet, files waiting for review. Sent only when there is something to do. */
export async function sendDailyDigest(now = new Date()): Promise<{ sent: boolean; reason?: string }> {
  if (!isSmtpConfigured()) return { sent: false, reason: "smtp not configured" };
  const settings = await getSettings();
  if (!settings.ownerEmail || !settings.dailyDigest) return { sent: false, reason: "digest disabled" };
  const [overdue, review, unassigned] = await Promise.all([
    listOverdue(settings.reminderAfterDays, now),
    listFilesAwaitingReview(),
    listUnassignedFiles(),
  ]);
  if (!overdue.length && !review.length && !unassigned.length) return { sent: false, reason: "nothing to report" };

  const lines: string[] = [];
  if (overdue.length) {
    lines.push(`טרם התקבלו ${overdue.length} טפסים:`);
    for (const c of overdue.slice(0, 30)) {
      const who = c.name ? `${c.role} (${c.name})` : c.role;
      lines.push(`• ${who} – ${c.projectName}, נשלח לפני ${daysSince(c.lastSentAt, now)} ימים`);
    }
  }
  if (review.length) lines.push(`${review.length} טפסים חתומים ממתינים לאישורך.`);
  if (unassigned.length) lines.push(`${unassigned.length} קבצים שהתקבלו לא שויכו ליועץ.`);

  const title = "סיכום יומי – טופס 4";
  await sendEmail({
    to: settings.ownerEmail,
    subject: title,
    text: [...lines, "", `למעבר לאפליקציה: ${appUrl()}`].join("\n"),
    html: wrapHtml(title, lines, appUrl(), "למעבר לאפליקציה"),
    senderName: settings.senderName,
  });
  return { sent: true };
}
