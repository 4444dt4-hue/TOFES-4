import "server-only";
import { eq } from "drizzle-orm";
import { ImapFlow, type MessageStructureObject } from "imapflow";
import { simpleParser } from "mailparser";
import { imapConfig, isImapConfigured, isWhatsAppConfigured, MAX_FILE_BYTES } from "./config";
import { isAcceptedFileType, safeContentType, withExtension } from "./file-types";
import { getDb } from "./db";
import { consultants, events, processedMessages, projects, settings } from "./db/schema";
import { getSettings } from "./data";
import { notifyOwnerFileReceived, notifyOwnerUnassignedFile } from "./notify";
import { DAY_MS } from "./progress";
import { makeKey, putFile } from "./storage";
import { refFromSubject } from "./tokens";
import { downloadMedia, parseWebhook, sendText } from "./whatsapp";
import {
  addEvent,
  claimMessage,
  matchByEmail,
  matchByPhone,
  matchByRef,
  registerReceivedFile,
  type MatchResult,
} from "./workflow";

/** Handling of files and messages that arrive by WhatsApp or email. */

function defaultFileName(contentType: string): string {
  return /pdf/i.test(contentType) ? "טופס" : /^image\//i.test(contentType) ? "תמונה" : "קובץ";
}

async function consultantContext(consultantId: string) {
  const db = await getDb();
  const rows = await db
    .select({ role: consultants.role, name: consultants.name, projectName: projects.name, projectId: projects.id })
    .from(consultants)
    .innerJoin(projects, eq(consultants.projectId, projects.id))
    .where(eq(consultants.id, consultantId));
  return rows[0] ?? null;
}

async function storeInbound(
  match: MatchResult,
  file: { data: Buffer; contentType: string; fileName: string },
  source: "whatsapp" | "email",
  sender: string,
  note: string,
): Promise<void> {
  const consultantId = match.consultant?.id ?? null;
  const key = makeKey(consultantId ? `received/${consultantId}` : "inbox", file.fileName);
  await putFile(key, file.data, file.contentType);
  await registerReceivedFile({
    consultantId,
    key,
    fileName: file.fileName,
    contentType: file.contentType,
    size: file.data.length,
    source,
    sender,
    note,
    match: match.match,
  });
  const via = source === "whatsapp" ? "בוואטסאפ" : "במייל";
  if (consultantId) {
    const ctx = await consultantContext(consultantId);
    if (ctx) {
      await notifyOwnerFileReceived({
        role: ctx.role,
        consultantName: ctx.name,
        projectName: ctx.projectName,
        fileName: file.fileName,
        via,
        path: `/projects/${ctx.projectId}/consultants/${consultantId}`,
      });
    }
  } else {
    await notifyOwnerUnassignedFile({ fileName: file.fileName, sender, via });
  }
}

// ---------------------------------------------------------------------------
// WhatsApp
// ---------------------------------------------------------------------------

export async function handleWhatsAppWebhook(payload: unknown): Promise<void> {
  const { messages, statuses } = parseWebhook(payload);
  const appSettings = await getSettings();

  for (const m of messages) {
    if (!m.id || !m.from) continue;
    if (!(await claimMessage(`wa:${m.id}`))) continue;
    const match = await matchByPhone(m.from);
    const sender = m.profileName ? `${m.from} (${m.profileName})` : m.from;

    if (m.media) {
      try {
        const media = await downloadMedia(m.media.id);
        if (media.data.length > MAX_FILE_BYTES) throw new Error("הקובץ גדול מדי");
        const fileName = withExtension(m.media.filename || defaultFileName(media.contentType), media.contentType);
        if (!isAcceptedFileType(media.contentType, fileName)) continue;
        const contentType = safeContentType(fileName, media.contentType);
        await storeInbound(match, { data: media.data, contentType, fileName }, "whatsapp", sender, m.media.caption);
        if (appSettings.sendMode === "auto" && isWhatsAppConfigured()) {
          await sendText(m.from, "תודה, הקובץ התקבל ויועבר לבדיקה. (הודעה אוטומטית)").catch(() => {});
        }
      } catch (err) {
        console.error("[whatsapp] could not store inbound media", err);
        if (match.consultant) {
          await addEvent({
            projectId: match.consultant.projectId,
            consultantId: match.consultant.id,
            type: "receive_failed",
            channel: "whatsapp",
            ok: false,
            message: `לא הצלחנו לשמור קובץ שהתקבל בוואטסאפ: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
      }
    } else if (m.text && match.consultant) {
      await addEvent({
        projectId: match.consultant.projectId,
        consultantId: match.consultant.id,
        type: "inbound_text",
        channel: "whatsapp",
        message: `הודעה בוואטסאפ: ${m.text.slice(0, 1000)}`,
      });
    }
  }

  for (const s of statuses) {
    if (s.status !== "failed" || !s.id) continue;
    const db = await getDb();
    const [sent] = await db.select().from(events).where(eq(events.externalId, s.id)).limit(1);
    if (!sent) continue;
    await addEvent({
      projectId: sent.projectId,
      consultantId: sent.consultantId,
      type: "delivery_failed",
      channel: "whatsapp",
      ok: false,
      message: `ההודעה בוואטסאפ לא נמסרה${s.error ? `: ${s.error}` : ""}`,
    });
  }
}

// ---------------------------------------------------------------------------
// Email (IMAP inbox)
// ---------------------------------------------------------------------------

function hasAttachment(node: MessageStructureObject | undefined): boolean {
  if (!node) return false;
  if (node.disposition?.toLowerCase() === "attachment") return true;
  if (node.dispositionParameters?.filename || node.parameters?.name) {
    if (!/^text\//i.test(node.type) && !/^multipart\//i.test(node.type)) return true;
  }
  return (node.childNodes ?? []).some(hasAttachment);
}

/**
 * Saves the attachments of one email that was identified as a consultant's reply.
 * Matching: the [T4-xxxx] reference in the subject first, then the sender address.
 */
export async function processEmailSource(
  source: Buffer,
  meta: { from: string; subject: string; ref: string | null },
): Promise<number> {
  const parsed = await simpleParser(source);
  let match: MatchResult = { consultant: null, match: "none" };
  if (meta.ref) match = await matchByRef(meta.ref);
  if (!match.consultant) match = await matchByEmail(meta.from);
  let stored = 0;
  for (const att of parsed.attachments) {
    const declared = att.contentType || "application/octet-stream";
    const fileName = withExtension(att.filename || defaultFileName(declared), declared);
    if (att.related && !att.filename) continue; // inline images of the email body
    if (!isAcceptedFileType(declared, fileName)) continue;
    if (att.size > MAX_FILE_BYTES) continue;
    const contentType = safeContentType(fileName, declared);
    await storeInbound(match, { data: att.content, contentType, fileName }, "email", meta.from, meta.subject);
    stored++;
  }
  return stored;
}

export interface InboxSyncResult {
  ok: boolean;
  scanned: number;
  files: number;
  error?: string;
}

let syncing: Promise<InboxSyncResult> | null = null;
let lastAttemptAt = 0;

/** When this server instance last tried to check the mailbox (successful or not). */
export function lastInboxAttempt(): number {
  return lastAttemptAt;
}

/**
 * Looks in the mailbox for replies from consultants (by the [T4-xxxx] reference in the
 * subject, or by a known consultant address) and saves their attachments.
 * Other emails are not read or stored.
 */
export function syncInbox(now = new Date()): Promise<InboxSyncResult> {
  if (!syncing) {
    lastAttemptAt = Date.now();
    syncing = runInboxSync(now).finally(() => {
      syncing = null;
    });
  }
  return syncing;
}

async function runInboxSync(now: Date): Promise<InboxSyncResult> {
  if (!isImapConfigured()) return { ok: false, scanned: 0, files: 0, error: "IMAP not configured" };
  const db = await getDb();
  const appSettings = await getSettings();
  const since = appSettings.lastInboxSyncAt
    ? new Date(appSettings.lastInboxSyncAt.getTime() - 2 * DAY_MS)
    : new Date(now.getTime() - 14 * DAY_MS);

  const known = await db
    .select({ email: consultants.email })
    .from(consultants)
    .innerJoin(projects, eq(consultants.projectId, projects.id))
    .where(eq(projects.archived, false));
  const knownEmails = new Set(known.map((k) => k.email.trim().toLowerCase()).filter(Boolean));

  const cfg = imapConfig();
  const client = new ImapFlow({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 993,
    auth: { user: cfg.user, pass: cfg.pass },
    logger: false,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 60_000,
  });

  let scanned = 0;
  let files = 0;
  try {
    await client.connect();
    const lock = await client.getMailboxLock(cfg.mailbox);
    try {
      const uids = await client.search({ since }, { uid: true });
      const candidates: { uid: number; from: string; subject: string; messageId: string; ref: string | null }[] = [];
      if (uids && uids.length) {
        for await (const msg of client.fetch(uids, { uid: true, envelope: true, bodyStructure: true }, { uid: true })) {
          scanned++;
          const from = msg.envelope?.from?.[0]?.address?.trim().toLowerCase() ?? "";
          const subject = msg.envelope?.subject ?? "";
          const ref = refFromSubject(subject);
          if (!ref && !knownEmails.has(from)) continue;
          if (!hasAttachment(msg.bodyStructure)) continue;
          const messageId = msg.envelope?.messageId || `uid:${msg.uid}:${from}:${subject}`;
          candidates.push({ uid: msg.uid, from, subject, messageId, ref });
        }
      }

      for (const cand of candidates) {
        const claimId = `email:${cand.messageId}`;
        const [seen] = await db
          .select({ id: processedMessages.id })
          .from(processedMessages)
          .where(eq(processedMessages.id, claimId));
        if (seen) continue;

        const full = await client.fetchOne(String(cand.uid), { source: true }, { uid: true });
        if (!full || !full.source) continue;
        files += await processEmailSource(full.source, cand);
        await claimMessage(claimId);
      }
    } finally {
      lock.release();
    }
    await client.logout();
    await db
      .update(settings)
      .set({ lastInboxSyncAt: now, lastInboxSyncError: null })
      .where(eq(settings.id, 1));
    return { ok: true, scanned, files };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[inbox] sync failed", err);
    client.close();
    await db.update(settings).set({ lastInboxSyncError: message }).where(eq(settings.id, 1));
    return { ok: false, scanned, files, error: message };
  }
}
