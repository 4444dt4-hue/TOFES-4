import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseStorage, supabaseConfig } from "./config";

/**
 * File storage for form files and signed forms.
 * Production: a private Supabase Storage bucket. Local development: the .data/files folder.
 */

export interface StoredFile {
  data: Buffer;
  contentType: string;
}

let supabase: SupabaseClient | null = null;

function sb(): SupabaseClient {
  if (!supabase) {
    const c = supabaseConfig();
    supabase = createClient(c.url, c.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabase;
}

function bucket() {
  return sb().storage.from(supabaseConfig().bucket);
}

let bucketReady: Promise<void> | null = null;

/** Creates the private bucket on first use, so it does not have to be created by hand. */
function ensureBucket(): Promise<void> {
  if (!bucketReady) {
    bucketReady = (async () => {
      const name = supabaseConfig().bucket;
      const { data } = await sb().storage.getBucket(name);
      if (data) return;
      const { error } = await sb().storage.createBucket(name, { public: false });
      if (error && !/already exists/i.test(error.message)) {
        bucketReady = null;
        throw new Error(`Could not create storage bucket "${name}": ${error.message}`);
      }
    })();
  }
  return bucketReady;
}

// Local files are for development only (production uses Supabase Storage); the
// turbopackIgnore comments keep the bundler from tracing the whole project for them.
const LOCAL_ROOT = () => process.env.LOCAL_FILES_DIR ?? path.join(process.cwd(), ".data", "files");

function localPath(key: string): string {
  const root = path.resolve(/*turbopackIgnore: true*/ LOCAL_ROOT());
  const full = path.resolve(/*turbopackIgnore: true*/ root, key);
  if (!full.startsWith(root + path.sep)) throw new Error("Invalid file key");
  return full;
}

/**
 * Builds an ASCII storage key like `received/<owner>/<uuid>.pdf`.
 * The original (often Hebrew) file name is kept in the database.
 */
export function makeKey(prefix: string, fileName: string): string {
  const ext = (fileName.match(/\.([A-Za-z0-9]{1,8})$/)?.[1] ?? "bin").toLowerCase();
  return `${prefix}/${randomUUID()}.${ext}`;
}

/**
 * A file name that is safe to store and show: no folders, no control characters,
 * limited length. Spaces and Hebrew are kept (storage keys are generated separately).
 */
export function safeFileName(name: string): string {
  const base = (name.split(/[\\/]/).pop() ?? "")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f<>:"|?*]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "");
  if (!base) return "file";
  if (base.length <= 150) return base;
  const ext = base.match(/\.[A-Za-z0-9]{1,8}$/)?.[0] ?? "";
  return base.slice(0, 150 - ext.length) + ext;
}

export async function putFile(key: string, data: Buffer, contentType: string): Promise<void> {
  if (isSupabaseStorage()) {
    await ensureBucket();
    const { error } = await bucket().upload(key, data, { contentType, upsert: false });
    if (error) throw new Error(`Storage upload failed: ${error.message}`);
    return;
  }
  if (process.env.VERCEL) {
    throw new Error("File storage is not configured. On Vercel set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see README).");
  }
  const full = localPath(key);
  await mkdir(/*turbopackIgnore: true*/ path.dirname(full), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ full, data);
  await writeFile(/*turbopackIgnore: true*/ `${full}.type`, contentType);
}

export async function getFile(key: string): Promise<StoredFile | null> {
  if (isSupabaseStorage()) {
    const { data, error } = await bucket().download(key);
    if (error || !data) return null;
    return { data: Buffer.from(await data.arrayBuffer()), contentType: data.type || "application/octet-stream" };
  }
  try {
    const full = localPath(key);
    const [data, contentType] = await Promise.all([
      readFile(/*turbopackIgnore: true*/ full),
      readFile(/*turbopackIgnore: true*/ `${full}.type`, "utf8").catch(() => "application/octet-stream"),
    ]);
    return { data, contentType };
  } catch {
    return null;
  }
}

export async function fileExists(key: string): Promise<boolean> {
  if (isSupabaseStorage()) {
    const { data } = await bucket().exists(key);
    return Boolean(data);
  }
  try {
    await stat(/*turbopackIgnore: true*/ localPath(key));
    return true;
  } catch {
    return false;
  }
}

export async function deleteFile(key: string): Promise<void> {
  if (isSupabaseStorage()) {
    await bucket().remove([key]);
    return;
  }
  const full = localPath(key);
  await rm(/*turbopackIgnore: true*/ full, { force: true });
  await rm(/*turbopackIgnore: true*/ `${full}.type`, { force: true });
}

/**
 * A time-limited URL for downloading the file directly from storage (Supabase only).
 * Returns null in local mode, where files are streamed by the app instead.
 */
export async function signedDownloadUrl(
  key: string,
  expiresInSeconds: number,
  downloadName?: string,
): Promise<string | null> {
  if (!isSupabaseStorage()) return null;
  const { data, error } = await bucket().createSignedUrl(key, expiresInSeconds, {
    download: downloadName ?? false,
  });
  if (error || !data) return null;
  return data.signedUrl;
}

/**
 * A URL the browser can upload a file to directly (Supabase only), so large files
 * do not pass through the app server. Returns null in local mode.
 */
export async function signedUploadUrl(key: string): Promise<string | null> {
  if (!isSupabaseStorage()) return null;
  await ensureBucket();
  const { data, error } = await bucket().createSignedUploadUrl(key);
  if (error || !data) throw new Error(`Could not create upload URL: ${error?.message ?? "unknown"}`);
  return data.signedUrl;
}

export function storageMode(): "supabase" | "local" {
  return isSupabaseStorage() ? "supabase" : "local";
}
