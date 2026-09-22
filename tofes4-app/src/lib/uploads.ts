import "server-only";
import { z } from "zod";
import { MAX_FILE_BYTES, MAX_PROXY_UPLOAD_BYTES } from "./config";
import { isAcceptedFileType, safeContentType } from "./file-types";
import { fileExists, makeKey, putFile, safeFileName, signedUploadUrl, storageMode } from "./storage";

/**
 * Upload protocol shared by the public upload page and the owner's uploads:
 *   1. init     -> the server picks a storage key; with Supabase it returns a signed URL
 *                  so the browser uploads straight to storage (no size limit of the host).
 *   2. complete -> the server checks the file arrived and records it.
 *   proxy       -> fallback: the browser sends the file to the app, which stores it.
 */

export const uploadInitSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().trim().max(200).default("application/octet-stream"),
  size: z.number().int().positive(),
});

export const uploadCompleteSchema = uploadInitSchema.extend({ key: z.string().min(1).max(500) });

export type UploadInit =
  | { ok: true; mode: "direct"; uploadUrl: string; key: string; proxyLimit: number }
  | { ok: true; mode: "proxy"; proxyLimit: number }
  | { ok: false; error: string };

export function validateFile(fileName: string, contentType: string, size: number): string | null {
  if (size > MAX_FILE_BYTES) return `הקובץ גדול מדי (עד ${Math.round(MAX_FILE_BYTES / 1024 / 1024)}MB)`;
  if (!isAcceptedFileType(contentType, fileName)) return "סוג הקובץ אינו נתמך. אפשר להעלות PDF, תמונה או מסמך Word.";
  return null;
}

export async function initUpload(prefix: string, input: z.infer<typeof uploadInitSchema>): Promise<UploadInit> {
  const problem = validateFile(input.fileName, input.contentType, input.size);
  if (problem) return { ok: false, error: problem };
  const proxyLimit = storageMode() === "supabase" ? MAX_PROXY_UPLOAD_BYTES : MAX_FILE_BYTES;
  if (storageMode() === "supabase") {
    const key = makeKey(prefix, input.fileName);
    const uploadUrl = await signedUploadUrl(key);
    if (uploadUrl) return { ok: true, mode: "direct", uploadUrl, key, proxyLimit };
  }
  return { ok: true, mode: "proxy", proxyLimit };
}

/** Confirms a direct upload. Returns the stored key, or an error. */
export async function completeUpload(
  prefix: string,
  input: z.infer<typeof uploadCompleteSchema>,
): Promise<{ ok: true; key: string } | { ok: false; error: string }> {
  if (!input.key.startsWith(`${prefix}/`) || input.key.includes("..")) return { ok: false, error: "מפתח קובץ לא תקין" };
  if (!(await fileExists(input.key))) return { ok: false, error: "הקובץ לא הגיע לאחסון, נסו שוב" };
  return { ok: true, key: input.key };
}

/** Stores a file sent to the app itself (PUT with the raw file as body). */
export async function proxyUpload(
  prefix: string,
  request: Request,
): Promise<{ ok: true; key: string; fileName: string; contentType: string; size: number } | { ok: false; error: string }> {
  const url = new URL(request.url);
  const fileName = safeFileName(url.searchParams.get("fileName") ?? "file");
  const contentType = safeContentType(fileName, request.headers.get("content-type") ?? "");
  const limit = storageMode() === "supabase" ? MAX_PROXY_UPLOAD_BYTES : MAX_FILE_BYTES;
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > limit) return { ok: false, error: "הקובץ גדול מדי להעלאה בדרך זו" };
  const data = Buffer.from(await request.arrayBuffer());
  if (!data.length) return { ok: false, error: "הקובץ ריק" };
  if (data.length > limit) return { ok: false, error: "הקובץ גדול מדי להעלאה בדרך זו" };
  const problem = validateFile(fileName, contentType, data.length);
  if (problem) return { ok: false, error: problem };
  const key = makeKey(prefix, fileName);
  await putFile(key, data, contentType);
  return { ok: true, key, fileName, contentType, size: data.length };
}
