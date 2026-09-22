import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { isolate } from "./messages";
import { consultants } from "./db/schema";
import { deleteFile, safeFileName } from "./storage";
import { addEvent, registerReceivedFile, UPLOADED_FORM_PREFIX } from "./workflow";

/** Uploads made by the owner: the blank form of a consultant, or a signed form received elsewhere. */

export type OwnerUploadPurpose = "form" | "signed";

export function isPurpose(value: string): value is OwnerUploadPurpose {
  return value === "form" || value === "signed";
}

export function ownerUploadPrefix(purpose: OwnerUploadPurpose, consultantId: string): string {
  return purpose === "form" ? `${UPLOADED_FORM_PREFIX}${consultantId}` : `received/${consultantId}`;
}

export async function loadConsultantRow(consultantId: string) {
  const db = await getDb();
  const [row] = await db.select().from(consultants).where(eq(consultants.id, consultantId));
  return row ?? null;
}

export async function recordOwnerUpload(
  purpose: OwnerUploadPurpose,
  consultantId: string,
  file: { key: string; fileName: string; contentType: string; size: number },
): Promise<void> {
  const db = await getDb();
  const c = await loadConsultantRow(consultantId);
  if (!c) throw new Error("consultant not found");
  const fileName = safeFileName(file.fileName);
  if (purpose === "form") {
    if (c.formFileKey && c.formFileKey !== file.key) await deleteFile(c.formFileKey).catch(() => {});
    await db
      .update(consultants)
      .set({ formFileKey: file.key, formFileName: fileName, updatedAt: new Date() })
      .where(eq(consultants.id, consultantId));
    await addEvent({ projectId: c.projectId, consultantId, type: "form_uploaded", message: `הועלה טופס: ${isolate(fileName)}` });
    return;
  }
  await registerReceivedFile({
    consultantId,
    key: file.key,
    fileName,
    contentType: file.contentType,
    size: file.size,
    source: "manual",
    sender: "",
    match: "manual",
  });
}
