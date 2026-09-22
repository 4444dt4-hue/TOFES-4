import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { getConsultantByToken } from "./data";
import { getDb } from "./db";
import { receivedFiles } from "./db/schema";
import { safeFileName } from "./storage";
import { notifyOwnerFileReceived } from "./notify";
import { registerReceivedFile } from "./workflow";

/** Shared logic of the public (token based) upload endpoints. */

const MAX_UPLOADS_PER_DAY = 20;

export async function consultantForUpload(token: string) {
  const row = await getConsultantByToken(token);
  if (!row || row.project.archived) return null;
  return row;
}

export async function tooManyUploads(consultantId: string): Promise<boolean> {
  const db = await getDb();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(receivedFiles)
    .where(
      and(
        eq(receivedFiles.consultantId, consultantId),
        eq(receivedFiles.source, "upload"),
        gt(receivedFiles.receivedAt, since),
      ),
    );
  return (row?.n ?? 0) >= MAX_UPLOADS_PER_DAY;
}

export function uploadPrefix(consultantId: string): string {
  return `received/${consultantId}`;
}

export async function recordPublicUpload(
  row: NonNullable<Awaited<ReturnType<typeof consultantForUpload>>>,
  file: { key: string; fileName: string; contentType: string; size: number; note?: string },
) {
  const fileName = safeFileName(file.fileName);
  await registerReceivedFile({
    consultantId: row.consultant.id,
    key: file.key,
    fileName,
    contentType: file.contentType,
    size: file.size,
    source: "upload",
    sender: row.consultant.name || row.consultant.role,
    note: (file.note ?? "").slice(0, 1000),
    match: "token",
  });
  await notifyOwnerFileReceived({
    role: row.consultant.role,
    consultantName: row.consultant.name,
    projectName: row.project.name,
    fileName,
    via: "דרך קישור ההעלאה",
    path: `/projects/${row.project.id}/consultants/${row.consultant.id}`,
  });
}
