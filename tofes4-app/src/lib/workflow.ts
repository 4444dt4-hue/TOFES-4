import "server-only";
import { and, asc, eq, inArray, like, ne, sql } from "drizzle-orm";
import { appUrl, isSmtpConfigured, isWhatsAppConfigured, MAX_FILE_BYTES, whatsappConfig } from "./config";
import { getDb } from "./db";
import {
  checklistItems,
  consultants,
  events,
  processedMessages,
  projects,
  receivedFiles,
  type Consultant,
  type FileMatch,
  type FileSource,
  type Project,
  type ReceivedFile,
} from "./db/schema";
import { getSettings } from "./data";
import { explainEmailError, sendEmail } from "./email";
import { UserError } from "./errors";
import {
  emailHtml,
  emailSubject,
  emailText,
  isolate,
  whatsappTemplateParams,
  whatsappText,
  type RequestMessageInput,
} from "./messages";
import { isAcceptedFileType, safeContentType, withExtension } from "./file-types";
import { fetchPublic, fileNameFromResponse, isPublicHttpUrl } from "./net";
import { isValidEmail, isWhatsAppCapable, mailtoLink, normalizePhone, waLink } from "./phone";
import type { ConsultantTemplate } from "./research/schema";
import { getFile, makeKey, putFile, safeFileName, signedDownloadUrl } from "./storage";
import { newToken, refFromToken } from "./tokens";
import { explainWhatsAppError, sendTemplate } from "./whatsapp";

/** Business operations shared by Server Actions, webhooks and the cron job. */

export async function addEvent(e: {
  projectId: string | null;
  consultantId?: string | null;
  type: string;
  channel?: string | null;
  ok?: boolean;
  message?: string;
  externalId?: string | null;
}): Promise<void> {
  const db = await getDb();
  await db.insert(events).values({
    projectId: e.projectId,
    consultantId: e.consultantId ?? null,
    type: e.type,
    channel: e.channel ?? null,
    ok: e.ok ?? true,
    message: e.message ?? "",
    externalId: e.externalId ?? null,
  });
}

// ---------------------------------------------------------------------------
// Consultants
// ---------------------------------------------------------------------------

export interface NewConsultant {
  role: string;
  name?: string;
  company?: string;
  email?: string;
  phone?: string;
  formTitle?: string;
  formUrl?: string;
  notes?: string;
  checklist?: string[];
}

export async function createConsultant(projectId: string, data: NewConsultant): Promise<string> {
  const db = await getDb();
  const role = data.role.trim();
  if (!role) throw new UserError("יש להזין תפקיד ליועץ");
  const [{ next }] = await db
    .select({ next: sql<number>`coalesce(max(${consultants.position}), -1) + 1`.mapWith(Number) })
    .from(consultants)
    .where(eq(consultants.projectId, projectId));
  const [row] = await db
    .insert(consultants)
    .values({
      projectId,
      role,
      name: data.name?.trim() ?? "",
      company: data.company?.trim() ?? "",
      email: data.email?.trim() ?? "",
      phone: data.phone?.trim() ?? "",
      formTitle: data.formTitle?.trim() ?? "",
      formUrl: data.formUrl?.trim() ?? "",
      notes: data.notes?.trim() ?? "",
      token: newToken(),
      position: next,
    })
    .returning({ id: consultants.id });
  const items = (data.checklist ?? []).map((t) => t.trim()).filter(Boolean);
  if (items.length) {
    await db
      .insert(checklistItems)
      .values(items.map((text, position) => ({ consultantId: row.id, text, position })));
  }
  return row.id;
}

/** Adds consultants from templates, skipping roles the project already has. Returns how many were added. */
export async function addConsultantsFromTemplates(projectId: string, templates: ConsultantTemplate[]): Promise<number> {
  const db = await getDb();
  const existing = await db
    .select({ role: consultants.role })
    .from(consultants)
    .where(eq(consultants.projectId, projectId));
  const have = new Set(existing.map((r) => r.role.trim()));
  let added = 0;
  for (const t of templates) {
    const role = t.role.trim();
    if (!role || have.has(role)) continue;
    have.add(role);
    await createConsultant(projectId, {
      role,
      formTitle: t.formTitle,
      formUrl: t.formUrl,
      notes: t.notes,
      checklist: t.checklist,
    });
    added++;
  }
  return added;
}

export async function checklistCounts(consultantId: string): Promise<{ total: number; done: number }> {
  const db = await getDb();
  const [row] = await db
    .select({
      total: sql<number>`count(*)`.mapWith(Number),
      done: sql<number>`count(*) filter (where ${checklistItems.done})`.mapWith(Number),
    })
    .from(checklistItems)
    .where(eq(checklistItems.consultantId, consultantId));
  return row ?? { total: 0, done: 0 };
}

async function loadConsultant(consultantId: string): Promise<{ consultant: Consultant; project: Project }> {
  const db = await getDb();
  const rows = await db
    .select({ consultant: consultants, project: projects })
    .from(consultants)
    .innerJoin(projects, eq(consultants.projectId, projects.id))
    .where(eq(consultants.id, consultantId));
  if (!rows[0]) throw new UserError("היועץ לא נמצא");
  return rows[0];
}

// ---------------------------------------------------------------------------
// Form files
// ---------------------------------------------------------------------------

/**
 * Makes sure the consultant's form is stored as a file. If only a link from the
 * authority's website is known, downloads it once. Returns null when there is no file.
 */
export async function ensureFormFile(c: Consultant): Promise<{ key: string; name: string } | null> {
  if (c.formFileKey) return { key: c.formFileKey, name: c.formFileName || "form.pdf" };
  if (!c.formUrl || !isPublicHttpUrl(c.formUrl)) return null;
  try {
    const res = await fetchPublic(c.formUrl, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    // A web page is not a form file; keep sending the link instead.
    if (!type || /text\/html/i.test(type)) return null;
    const length = Number(res.headers.get("content-length") ?? 0);
    if (length > MAX_FILE_BYTES) return null;
    const data = Buffer.from(await res.arrayBuffer());
    if (!data.length || data.length > MAX_FILE_BYTES) return null;
    const name = withExtension(fileNameFromResponse(res.url || c.formUrl, res.headers.get("content-disposition")), type);
    if (!isAcceptedFileType(type, name)) return null;
    const key = makeKey(`${DOWNLOADED_FORM_PREFIX}${c.id}`, name);
    await putFile(key, data, safeContentType(name, type));
    const db = await getDb();
    await db
      .update(consultants)
      .set({ formFileKey: key, formFileName: name, updatedAt: new Date() })
      .where(eq(consultants.id, c.id));
    return { key, name };
  } catch {
    return null;
  }
}

/** Key prefixes of form files: downloaded from the authority's link, or uploaded by the user. */
export const DOWNLOADED_FORM_PREFIX = "forms/";
export const UPLOADED_FORM_PREFIX = "forms-uploaded/";

export function uploadLink(token: string): string {
  return `${appUrl()}/u/${token}`;
}

// ---------------------------------------------------------------------------
// Sending signature requests
// ---------------------------------------------------------------------------

export type Channel = "whatsapp" | "email";

export interface ChannelResult {
  channel: Channel;
  /** sent = delivered to the provider; manual = the user has to press send; failed; skipped = no contact detail */
  status: "sent" | "manual" | "failed" | "skipped";
  message: string;
  /** For manual sending: a wa.me / mailto link with the message filled in. */
  link?: string;
}

function messageInput(
  c: Consultant,
  project: Project,
  senderName: string,
  reminder: boolean,
  hasAttachment: boolean,
): RequestMessageInput {
  return {
    consultantName: c.name,
    role: c.role,
    formTitle: c.formTitle,
    projectName: project.name,
    projectAddress: project.address,
    senderName,
    link: uploadLink(c.token),
    ref: refFromToken(c.token),
    reminder,
    hasAttachment,
  };
}

/** wa.me / mailto links with the message filled in (for sending from the user's own apps). */
export function buildManualLinks(c: Consultant, project: Project, senderName: string, reminder: boolean) {
  const input = messageInput(c, project, senderName, reminder, false);
  return {
    whatsapp: c.phone && isWhatsAppCapable(c.phone) ? waLink(c.phone, whatsappText(input)) : null,
    email: c.email && isValidEmail(c.email) ? mailtoLink(c.email, emailSubject(input), emailText(input)) : null,
    text: whatsappText(input),
    link: input.link,
  };
}

export async function manualLinks(consultantId: string, reminder: boolean) {
  const { consultant: c, project } = await loadConsultant(consultantId);
  const settings = await getSettings();
  return buildManualLinks(c, project, settings.senderName, reminder);
}

/** Storage keys of every file that belongs to the given consultants (for cleanup on delete). */
export async function fileKeysOfConsultants(consultantIds: string[]): Promise<string[]> {
  if (!consultantIds.length) return [];
  const db = await getDb();
  const [files, forms] = await Promise.all([
    db.select({ key: receivedFiles.fileKey }).from(receivedFiles).where(inArray(receivedFiles.consultantId, consultantIds)),
    db.select({ key: consultants.formFileKey }).from(consultants).where(inArray(consultants.id, consultantIds)),
  ]);
  return [...files.map((f) => f.key), ...forms.map((f) => f.key)].filter((k): k is string => Boolean(k));
}

async function markSent(c: Consultant, now = new Date()): Promise<void> {
  const db = await getDb();
  await db
    .update(consultants)
    .set({
      status: c.status === "pending" ? "sent" : c.status,
      firstSentAt: c.firstSentAt ?? now,
      lastSentAt: now,
      sendCount: sql`${consultants.sendCount} + 1`,
      updatedAt: now,
    })
    .where(eq(consultants.id, c.id));
}

/**
 * Sends the signature request (or a reminder) to a consultant.
 * Automatic mode sends through the WhatsApp Cloud API and SMTP where configured;
 * anything that cannot be sent automatically comes back as a manual link.
 */
export async function sendSignatureRequest(
  consultantId: string,
  opts: { reminder?: boolean } = {},
): Promise<ChannelResult[]> {
  const { consultant: c, project } = await loadConsultant(consultantId);
  if (c.status === "approved") throw new UserError("הטופס של יועץ זה כבר אושר");
  const counts = await checklistCounts(c.id);
  if (counts.done < counts.total) {
    throw new UserError("אי אפשר לשלוח לחתימה לפני שכל סעיפי הצ'קליסט של היועץ סומנו כבוצעו");
  }
  const hasPhone = Boolean(c.phone.trim());
  const hasEmail = Boolean(c.email.trim());
  if (!hasPhone && !hasEmail) throw new UserError("חסרים טלפון ומייל ליועץ");

  const settings = await getSettings();
  const auto = settings.sendMode === "auto";
  const reminder = opts.reminder ?? c.sendCount > 0;
  const eventType = reminder ? "reminder" : "sent";
  const form = await ensureFormFile(c);
  const results: ChannelResult[] = [];

  // WhatsApp
  if (!hasPhone) {
    results.push({ channel: "whatsapp", status: "skipped", message: "אין מספר טלפון" });
  } else if (!isWhatsAppCapable(c.phone)) {
    results.push({ channel: "whatsapp", status: "skipped", message: "המספר אינו מספר נייד, ולכן לא נשלח בוואטסאפ" });
  } else {
    const input = messageInput(c, project, settings.senderName, reminder, false);
    const manual = waLink(c.phone, whatsappText(input));
    if (auto && isWhatsAppConfigured()) {
      try {
        const cfg = whatsappConfig();
        let template = reminder ? cfg.templateReminder : cfg.templateRequest;
        let header: { link: string; filename: string } | undefined;
        if (!reminder && cfg.templateRequestWithDocument && form) {
          const link =
            (await signedDownloadUrl(form.key, 7 * 24 * 3600, form.name)) ??
            `${appUrl()}/api/public/${c.token}/form`;
          template = cfg.templateRequestWithDocument;
          header = { link, filename: form.name };
        }
        const messageId = await sendTemplate(c.phone, template, whatsappTemplateParams(input), header);
        results.push({ channel: "whatsapp", status: "sent", message: "נשלח בוואטסאפ" });
        await addEvent({
          projectId: project.id,
          consultantId: c.id,
          type: eventType,
          channel: "whatsapp",
          message: "נשלח בוואטסאפ",
          externalId: messageId || null,
        });
      } catch (err) {
        const message = explainWhatsAppError(err);
        results.push({ channel: "whatsapp", status: "failed", message, link: manual });
        await addEvent({
          projectId: project.id,
          consultantId: c.id,
          type: "send_failed",
          channel: "whatsapp",
          ok: false,
          message,
        });
      }
    } else {
      results.push({
        channel: "whatsapp",
        status: "manual",
        message: auto ? "וואטסאפ אוטומטי עוד לא חובר - לחצו כדי לשלוח מהוואטסאפ שלכם" : "לחצו כדי לשלוח מהוואטסאפ שלכם",
        link: manual,
      });
    }
  }

  // Email
  if (!hasEmail) {
    results.push({ channel: "email", status: "skipped", message: "אין כתובת מייל" });
  } else if (!isValidEmail(c.email)) {
    results.push({ channel: "email", status: "skipped", message: "כתובת המייל אינה תקינה" });
  } else {
    const plain = messageInput(c, project, settings.senderName, reminder, false);
    const manual = mailtoLink(c.email, emailSubject(plain), emailText(plain));
    if (auto && isSmtpConfigured()) {
      try {
        const attachment = form ? await getFile(form.key) : null;
        const input = messageInput(c, project, settings.senderName, reminder, Boolean(attachment));
        const messageId = await sendEmail({
          to: c.email,
          subject: emailSubject(input),
          text: emailText(input),
          html: emailHtml(input),
          senderName: settings.senderName,
          attachments: attachment && form
            ? [{ filename: form.name, content: attachment.data, contentType: attachment.contentType }]
            : undefined,
        });
        results.push({ channel: "email", status: "sent", message: "נשלח במייל" });
        await addEvent({
          projectId: project.id,
          consultantId: c.id,
          type: eventType,
          channel: "email",
          message: attachment ? "נשלח במייל עם הטופס מצורף" : "נשלח במייל",
          externalId: messageId || null,
        });
      } catch (err) {
        const message = explainEmailError(err);
        results.push({ channel: "email", status: "failed", message, link: manual });
        await addEvent({
          projectId: project.id,
          consultantId: c.id,
          type: "send_failed",
          channel: "email",
          ok: false,
          message,
        });
      }
    } else {
      results.push({
        channel: "email",
        status: "manual",
        message: auto ? "שליחת מייל אוטומטית עוד לא הוגדרה - לחצו כדי לשלוח מהמייל שלכם" : "לחצו כדי לשלוח מהמייל שלכם",
        link: manual,
      });
    }
  }

  if (results.some((r) => r.status === "sent")) await markSent(c);
  return results;
}

/** Called when the user sent the message themselves (wa.me / mailto link). */
export async function markManualSend(consultantId: string, channel: Channel, reminder: boolean): Promise<void> {
  const { consultant: c, project } = await loadConsultant(consultantId);
  if (c.status === "approved") return;
  const counts = await checklistCounts(c.id);
  if (counts.done < counts.total) {
    throw new UserError("אי אפשר לשלוח לחתימה לפני שכל סעיפי הצ'קליסט של היועץ סומנו כבוצעו");
  }
  await markSent(c);
  await addEvent({
    projectId: project.id,
    consultantId: c.id,
    type: reminder ? "reminder" : "sent",
    channel,
    message: channel === "whatsapp" ? "נשלח ידנית מהוואטסאפ" : "נשלח ידנית מהמייל",
  });
}

// ---------------------------------------------------------------------------
// Received files
// ---------------------------------------------------------------------------

export interface IncomingFile {
  consultantId: string | null;
  key: string;
  fileName: string;
  contentType: string;
  size: number;
  source: FileSource;
  sender?: string;
  note?: string;
  match: FileMatch;
}

export async function registerReceivedFile(input: IncomingFile): Promise<ReceivedFile> {
  const db = await getDb();
  input = { ...input, fileName: safeFileName(input.fileName) };
  const [file] = await db
    .insert(receivedFiles)
    .values({
      consultantId: input.consultantId,
      fileKey: input.key,
      fileName: input.fileName,
      contentType: input.contentType,
      size: input.size,
      source: input.source,
      sender: input.sender ?? "",
      note: input.note ?? "",
      match: input.match,
    })
    .returning();
  if (input.consultantId) {
    const { consultant: c, project } = await loadConsultant(input.consultantId);
    const now = new Date();
    await db
      .update(consultants)
      .set({ status: c.status === "approved" ? "approved" : "received", receivedAt: now, updatedAt: now })
      .where(eq(consultants.id, c.id));
    const via: Record<FileSource, string> = {
      upload: "דרך קישור ההעלאה",
      whatsapp: "בוואטסאפ",
      email: "במייל",
      manual: "הועלה ידנית",
    };
    await addEvent({
      projectId: project.id,
      consultantId: c.id,
      type: "received",
      channel: input.source,
      message: `התקבל קובץ ${via[input.source]}: ${isolate(input.fileName)}${input.match === "ambiguous" ? " (שויך אוטומטית - כדאי לוודא)" : ""}`,
    });
  }
  return file;
}

export async function approveFile(fileId: string): Promise<void> {
  const db = await getDb();
  const [file] = await db.select().from(receivedFiles).where(eq(receivedFiles.id, fileId));
  if (!file) throw new UserError("הקובץ לא נמצא");
  if (!file.consultantId) throw new UserError("יש לשייך את הקובץ ליועץ לפני האישור");
  const { consultant: c, project } = await loadConsultant(file.consultantId);
  const now = new Date();
  await db.update(receivedFiles).set({ status: "accepted" }).where(eq(receivedFiles.id, fileId));
  await db
    .update(consultants)
    .set({ status: "approved", approvedAt: c.approvedAt ?? now, updatedAt: now })
    .where(eq(consultants.id, c.id));
  await addEvent({
    projectId: project.id,
    consultantId: c.id,
    type: "approved",
    message: `הטופס החתום אושר: ${isolate(file.fileName)}`,
  });
}

async function statusWithoutApproval(c: Consultant): Promise<"received" | "sent" | "pending"> {
  const db = await getDb();
  const [pending] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(receivedFiles)
    .where(and(eq(receivedFiles.consultantId, c.id), eq(receivedFiles.status, "new")));
  if (pending.n > 0) return "received";
  return c.sendCount > 0 ? "sent" : "pending";
}

export async function rejectFile(fileId: string, reason: string): Promise<void> {
  const db = await getDb();
  const [file] = await db.select().from(receivedFiles).where(eq(receivedFiles.id, fileId));
  if (!file) throw new UserError("הקובץ לא נמצא");
  await db
    .update(receivedFiles)
    .set({ status: "rejected", note: reason.trim() || file.note })
    .where(eq(receivedFiles.id, fileId));
  if (!file.consultantId) return;
  const { consultant: c, project } = await loadConsultant(file.consultantId);
  if (c.status === "received") {
    const status = await statusWithoutApproval(c);
    await db
      .update(consultants)
      .set({ status, receivedAt: status === "received" ? c.receivedAt : null, updatedAt: new Date() })
      .where(eq(consultants.id, c.id));
  }
  await addEvent({
    projectId: project.id,
    consultantId: c.id,
    type: "rejected",
    ok: false,
    message: `הקובץ נדחה: ${isolate(file.fileName)}${reason.trim() ? ` - ${reason.trim()}` : ""}`,
  });
}

export async function assignFile(fileId: string, consultantId: string): Promise<void> {
  const db = await getDb();
  const [file] = await db.select().from(receivedFiles).where(eq(receivedFiles.id, fileId));
  if (!file) throw new UserError("הקובץ לא נמצא");
  const previous = file.consultantId;
  const { consultant: c, project } = await loadConsultant(consultantId);
  await db
    .update(receivedFiles)
    .set({ consultantId, match: "manual", status: "new" })
    .where(eq(receivedFiles.id, fileId));
  const now = new Date();
  await db
    .update(consultants)
    .set({ status: c.status === "approved" ? "approved" : "received", receivedAt: now, updatedAt: now })
    .where(eq(consultants.id, c.id));
  await addEvent({
    projectId: project.id,
    consultantId: c.id,
    type: "received",
    channel: file.source,
    message: `קובץ שויך ידנית: ${isolate(file.fileName)}`,
  });
  if (previous && previous !== consultantId) {
    const prev = await loadConsultant(previous).catch(() => null);
    if (prev && prev.consultant.status === "received") {
      const status = await statusWithoutApproval(prev.consultant);
      await db
        .update(consultants)
        .set({ status, receivedAt: status === "received" ? prev.consultant.receivedAt : null, updatedAt: now })
        .where(eq(consultants.id, previous));
    }
  }
}

/** For forms handed over outside the app (e.g. on paper). */
export async function markApprovedManually(consultantId: string): Promise<void> {
  const db = await getDb();
  const { consultant: c, project } = await loadConsultant(consultantId);
  const now = new Date();
  await db
    .update(consultants)
    .set({ status: "approved", approvedAt: c.approvedAt ?? now, updatedAt: now })
    .where(eq(consultants.id, c.id));
  await addEvent({ projectId: project.id, consultantId: c.id, type: "approved", message: "סומן כאושר ידנית" });
}

export async function reopenConsultant(consultantId: string): Promise<void> {
  const db = await getDb();
  const { consultant: c, project } = await loadConsultant(consultantId);
  const status = await statusWithoutApproval(c);
  await db
    .update(consultants)
    .set({ status, approvedAt: null, updatedAt: new Date() })
    .where(eq(consultants.id, c.id));
  await addEvent({ projectId: project.id, consultantId: c.id, type: "reopened", message: "האישור בוטל והטופס נפתח מחדש" });
}

// ---------------------------------------------------------------------------
// Matching inbound messages to consultants
// ---------------------------------------------------------------------------

export interface MatchResult {
  consultant: Consultant | null;
  match: FileMatch;
}

const OPEN_ORDER: Record<string, number> = { sent: 0, received: 1, pending: 2, approved: 3 };

function pickCandidate(candidates: Consultant[]): MatchResult {
  if (!candidates.length) return { consultant: null, match: "none" };
  const sorted = [...candidates].sort((a, b) => {
    const byStatus = (OPEN_ORDER[a.status] ?? 9) - (OPEN_ORDER[b.status] ?? 9);
    if (byStatus) return byStatus;
    return (b.lastSentAt?.getTime() ?? 0) - (a.lastSentAt?.getTime() ?? 0);
  });
  const open = candidates.filter((c) => c.status !== "approved");
  const unique = open.length === 1 || (open.length === 0 && candidates.length === 1);
  return { consultant: sorted[0], match: unique ? "sender" : "ambiguous" };
}

async function activeConsultants(): Promise<Consultant[]> {
  const db = await getDb();
  const rows = await db
    .select({ consultant: consultants })
    .from(consultants)
    .innerJoin(projects, eq(consultants.projectId, projects.id))
    .where(eq(projects.archived, false))
    .orderBy(asc(consultants.createdAt));
  return rows.map((r) => r.consultant);
}

export async function matchByPhone(phone: string): Promise<MatchResult> {
  const n = normalizePhone(phone);
  if (!n) return { consultant: null, match: "none" };
  const all = await activeConsultants();
  return pickCandidate(all.filter((c) => c.phone && normalizePhone(c.phone) === n));
}

export async function matchByEmail(email: string): Promise<MatchResult> {
  const e = email.trim().toLowerCase();
  if (!e) return { consultant: null, match: "none" };
  const all = await activeConsultants();
  return pickCandidate(all.filter((c) => c.email.trim().toLowerCase() === e));
}

export async function matchByRef(ref: string): Promise<MatchResult> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(consultants)
    .where(and(like(consultants.token, `${ref.replace(/[%_\\]/g, "\\$&")}%`), ne(consultants.token, "")));
  if (rows.length === 1) return { consultant: rows[0], match: "token" };
  return { consultant: null, match: "none" };
}

/** Records that an inbound message was handled. Returns false if it was already handled. */
export async function claimMessage(id: string): Promise<boolean> {
  const db = await getDb();
  const rows = await db
    .insert(processedMessages)
    .values({ id })
    .onConflictDoNothing()
    .returning({ id: processedMessages.id });
  return rows.length > 0;
}
