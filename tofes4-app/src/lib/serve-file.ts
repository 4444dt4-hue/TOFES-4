import "server-only";
import { isInlineType, safeContentType } from "./file-types";
import { getFile, signedDownloadUrl, storageMode } from "./storage";

function contentDisposition(kind: "inline" | "attachment", fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "file";
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

/** Sends a stored file to the browser: a redirect to a short-lived storage URL, or the bytes (local mode). */
export async function serveStoredFile(key: string, fileName: string, download = false): Promise<Response> {
  if (storageMode() === "supabase") {
    const url = await signedDownloadUrl(key, 300, download ? fileName : undefined);
    if (!url) return new Response("הקובץ לא נמצא", { status: 404 });
    return Response.redirect(url, 302);
  }
  const file = await getFile(key);
  if (!file) return new Response("הקובץ לא נמצא", { status: 404 });
  const type = safeContentType(fileName, file.contentType);
  const inline = !download && isInlineType(type);
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Content-Disposition": contentDisposition(inline ? "inline" : "attachment", fileName),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  };
  // PDFs need the browser's viewer, which does not run in a sandbox; everything else is sandboxed.
  if (type !== "application/pdf") headers["Content-Security-Policy"] = "sandbox; default-src 'none'; img-src 'self' data:";
  return new Response(new Uint8Array(file.data), { headers });
}
