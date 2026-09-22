"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { checklistItems, consultants, receivedFiles } from "@/lib/db/schema";
import { errorMessage, UserError } from "@/lib/errors";
import { deleteFile } from "@/lib/storage";
import {
  addEvent,
  approveFile,
  DOWNLOADED_FORM_PREFIX,
  assignFile,
  checklistCounts,
  createConsultant,
  fileKeysOfConsultants,
  manualLinks,
  markApprovedManually,
  markManualSend,
  rejectFile,
  reopenConsultant,
  sendSignatureRequest,
  type Channel,
  type ChannelResult,
} from "@/lib/workflow";

export type FormState = { error?: string; ok?: boolean; message?: string } | undefined;

const consultantFields = z.object({
  role: z.string().trim().min(1, "יש להזין תפקיד").max(200),
  name: z.string().trim().max(200).default(""),
  company: z.string().trim().max(200).default(""),
  email: z
    .string()
    .trim()
    .max(200)
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "כתובת המייל אינה תקינה")
    .default(""),
  phone: z.string().trim().max(40).default(""),
  formTitle: z.string().trim().max(300).default(""),
  formUrl: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => !v || /^https?:\/\//i.test(v), "הקישור לטופס צריך להתחיל ב-https://")
    .default(""),
  notes: z.string().trim().max(5000).default(""),
});

function fields(formData: FormData) {
  const obj: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") obj[k] = v;
  return consultantFields.safeParse(obj);
}

async function projectOf(consultantId: string): Promise<string> {
  const db = await getDb();
  const [row] = await db
    .select({ projectId: consultants.projectId })
    .from(consultants)
    .where(eq(consultants.id, consultantId));
  if (!row) throw new UserError("היועץ לא נמצא");
  return row.projectId;
}

function revalidateConsultant(projectId: string, consultantId?: string) {
  revalidatePath(`/projects/${projectId}`);
  if (consultantId) revalidatePath(`/projects/${projectId}/consultants/${consultantId}`);
  revalidatePath("/");
}

export async function addConsultant(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await assertUser();
  const parsed = fields(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "נתונים לא תקינים" };
  try {
    await createConsultant(projectId, parsed.data);
  } catch (err) {
    return { error: errorMessage(err) };
  }
  revalidateConsultant(projectId);
  return { ok: true, message: "היועץ נוסף" };
}

export async function updateConsultant(consultantId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await assertUser();
  const parsed = fields(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "נתונים לא תקינים" };
  try {
    const db = await getDb();
    const [before] = await db.select().from(consultants).where(eq(consultants.id, consultantId));
    if (!before) throw new UserError("היועץ לא נמצא");
    // A form file that was downloaded from the old link is dropped when the link changes
    // (files the user uploaded are kept).
    const dropDownloaded =
      before.formUrl !== parsed.data.formUrl && Boolean(before.formFileKey?.startsWith(DOWNLOADED_FORM_PREFIX));
    await db
      .update(consultants)
      .set({
        ...parsed.data,
        ...(dropDownloaded ? { formFileKey: null, formFileName: null } : {}),
        updatedAt: new Date(),
      })
      .where(eq(consultants.id, consultantId));
    if (dropDownloaded && before.formFileKey) await deleteFile(before.formFileKey).catch(() => {});
    revalidateConsultant(before.projectId, consultantId);
  } catch (err) {
    return { error: errorMessage(err) };
  }
  return { ok: true, message: "הפרטים נשמרו" };
}

export async function deleteConsultant(consultantId: string, goToProject = false): Promise<void> {
  await assertUser();
  const projectId = await projectOf(consultantId);
  const db = await getDb();
  const keys = await fileKeysOfConsultants([consultantId]);
  await db.delete(receivedFiles).where(eq(receivedFiles.consultantId, consultantId));
  await db.delete(consultants).where(eq(consultants.id, consultantId));
  await Promise.all(keys.map((k) => deleteFile(k).catch(() => {})));
  revalidateConsultant(projectId);
  if (goToProject) redirect(`/projects/${projectId}`);
}

// Checklist ------------------------------------------------------------------

export async function toggleChecklistItem(itemId: string, done: boolean): Promise<void> {
  await assertUser();
  const db = await getDb();
  const [item] = await db
    .update(checklistItems)
    .set({ done, doneAt: done ? new Date() : null })
    .where(eq(checklistItems.id, itemId))
    .returning();
  if (!item) return;
  const projectId = await projectOf(item.consultantId);
  const counts = await checklistCounts(item.consultantId);
  if (done && counts.total > 0 && counts.done === counts.total) {
    await addEvent({
      projectId,
      consultantId: item.consultantId,
      type: "checklist_complete",
      message: "כל סעיפי הצ'קליסט בוצעו - אפשר לשלוח לחתימה",
    });
  }
  revalidateConsultant(projectId, item.consultantId);
}

export async function addChecklistItem(consultantId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await assertUser();
  const text = String(formData.get("text") ?? "").trim();
  if (!text) return { error: "יש להזין סעיף" };
  if (text.length > 500) return { error: "הסעיף ארוך מדי" };
  try {
    const db = await getDb();
    const [{ next }] = await db
      .select({ next: sql<number>`coalesce(max(${checklistItems.position}), -1) + 1`.mapWith(Number) })
      .from(checklistItems)
      .where(eq(checklistItems.consultantId, consultantId));
    await db.insert(checklistItems).values({ consultantId, text, position: next });
    revalidateConsultant(await projectOf(consultantId), consultantId);
  } catch (err) {
    return { error: errorMessage(err) };
  }
  return { ok: true };
}

export async function updateChecklistItem(itemId: string, text: string): Promise<void> {
  await assertUser();
  const clean = text.trim().slice(0, 500);
  if (!clean) return;
  const db = await getDb();
  const [item] = await db.update(checklistItems).set({ text: clean }).where(eq(checklistItems.id, itemId)).returning();
  if (item) revalidateConsultant(await projectOf(item.consultantId), item.consultantId);
}

export async function deleteChecklistItem(itemId: string): Promise<void> {
  await assertUser();
  const db = await getDb();
  const [item] = await db.delete(checklistItems).where(eq(checklistItems.id, itemId)).returning();
  if (item) revalidateConsultant(await projectOf(item.consultantId), item.consultantId);
}

// Sending --------------------------------------------------------------------

export async function sendRequest(
  consultantId: string,
  reminder: boolean,
): Promise<{ ok: true; results: ChannelResult[] } | { ok: false; error: string }> {
  await assertUser();
  try {
    const results = await sendSignatureRequest(consultantId, { reminder });
    revalidateConsultant(await projectOf(consultantId), consultantId);
    return { ok: true, results };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function recordManualSend(consultantId: string, channel: Channel, reminder: boolean) {
  await assertUser();
  try {
    await markManualSend(consultantId, channel, reminder);
    revalidateConsultant(await projectOf(consultantId), consultantId);
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errorMessage(err) };
  }
}

export async function getManualLinks(consultantId: string, reminder: boolean) {
  await assertUser();
  return manualLinks(consultantId, reminder);
}

// Received files ---------------------------------------------------------------

async function afterFileChange(fileId: string) {
  const db = await getDb();
  const [file] = await db.select().from(receivedFiles).where(eq(receivedFiles.id, fileId));
  if (file?.consultantId) revalidateConsultant(await projectOf(file.consultantId), file.consultantId);
  revalidatePath("/inbox");
  revalidatePath("/");
}

export async function approveReceivedFile(fileId: string) {
  await assertUser();
  try {
    await approveFile(fileId);
    await afterFileChange(fileId);
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errorMessage(err) };
  }
}

export async function rejectReceivedFile(fileId: string, reason: string) {
  await assertUser();
  try {
    await rejectFile(fileId, reason);
    await afterFileChange(fileId);
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errorMessage(err) };
  }
}

export async function assignReceivedFile(fileId: string, consultantId: string) {
  await assertUser();
  try {
    await assignFile(fileId, consultantId);
    await afterFileChange(fileId);
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: errorMessage(err) };
  }
}

export async function deleteReceivedFile(fileId: string) {
  await assertUser();
  const db = await getDb();
  const [file] = await db.delete(receivedFiles).where(eq(receivedFiles.id, fileId)).returning();
  if (!file) return;
  await deleteFile(file.fileKey).catch(() => {});
  if (file.consultantId) {
    const [c] = await db.select().from(consultants).where(eq(consultants.id, file.consultantId));
    if (c && c.status === "received") {
      const remaining = await db
        .select({ id: receivedFiles.id })
        .from(receivedFiles)
        .where(and(eq(receivedFiles.consultantId, c.id), eq(receivedFiles.status, "new")));
      if (!remaining.length) {
        await db
          .update(consultants)
          .set({ status: c.sendCount > 0 ? "sent" : "pending", receivedAt: null, updatedAt: new Date() })
          .where(eq(consultants.id, c.id));
      }
    }
    revalidateConsultant(c?.projectId ?? "", file.consultantId);
  }
  revalidatePath("/inbox");
}

export async function approveWithoutFile(consultantId: string) {
  await assertUser();
  await markApprovedManually(consultantId);
  revalidateConsultant(await projectOf(consultantId), consultantId);
}

export async function reopen(consultantId: string) {
  await assertUser();
  await reopenConsultant(consultantId);
  revalidateConsultant(await projectOf(consultantId), consultantId);
}

export async function removeFormFile(consultantId: string) {
  await assertUser();
  const db = await getDb();
  const [c] = await db.select().from(consultants).where(eq(consultants.id, consultantId));
  if (!c) return;
  if (c.formFileKey) await deleteFile(c.formFileKey).catch(() => {});
  await db
    .update(consultants)
    .set({ formFileKey: null, formFileName: null, updatedAt: new Date() })
    .where(eq(consultants.id, consultantId));
  revalidateConsultant(c.projectId, consultantId);
}
