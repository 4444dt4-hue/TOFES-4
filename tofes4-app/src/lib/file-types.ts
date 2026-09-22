/** File types accepted as forms / signed forms, and safe content types for serving them. */

const ACCEPTED_TYPES = [
  /^application\/pdf$/i,
  /^image\/(png|jpe?g|webp|gif|heic|heif|tiff)$/i,
  /^application\/msword$/i,
  /^application\/vnd\.openxmlformats-officedocument\./i,
  /^application\/vnd\.ms-excel$/i,
];

const BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  tif: "image/tiff",
  tiff: "image/tiff",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** Types a browser may show inline (never HTML or SVG). */
const INLINE_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export const ACCEPT_ATTRIBUTE =
  ".pdf,.jpg,.jpeg,.png,.heic,.heif,.webp,.tif,.tiff,.doc,.docx,.xls,.xlsx,application/pdf,image/*";

function extension(fileName: string): string {
  return fileName.match(/\.([A-Za-z0-9]{1,8})$/)?.[1]?.toLowerCase() ?? "";
}

export function isAcceptedFileType(contentType: string, fileName = ""): boolean {
  if (BY_EXTENSION[extension(fileName)]) return true;
  return ACCEPTED_TYPES.some((re) => re.test(contentType.split(";")[0].trim()));
}

/** The content type to store and serve: decided by the extension when known, never trusted blindly. */
export function safeContentType(fileName: string, declared: string): string {
  const byExt = BY_EXTENSION[extension(fileName)];
  if (byExt) return byExt;
  const clean = declared.split(";")[0].trim().toLowerCase();
  return ACCEPTED_TYPES.some((re) => re.test(clean)) ? clean : "application/octet-stream";
}

export function isInlineType(contentType: string): boolean {
  return INLINE_TYPES.has(contentType);
}

/** Adds an extension to names that have none (e.g. WhatsApp images), based on the content type. */
export function withExtension(fileName: string, contentType: string): string {
  if (extension(fileName)) return fileName;
  const ext = Object.entries(BY_EXTENSION).find(([, type]) => type === contentType.split(";")[0].trim())?.[0];
  return ext ? `${fileName}.${ext}` : fileName;
}
