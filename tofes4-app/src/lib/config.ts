import "server-only";

/** Reads configuration from environment variables and reports which integrations are set up. */

function v(name: string): string {
  return (process.env[name] ?? "").trim();
}

/** Public base URL of the app, used in links sent to consultants. */
export function appUrl(): string {
  const explicit = v("APP_URL");
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = v("VERCEL_PROJECT_PRODUCTION_URL");
  if (vercel) return `https://${vercel}`;
  return `http://localhost:${v("PORT") || "3000"}`;
}

export const whatsappConfig = () => ({
  token: v("WHATSAPP_TOKEN"),
  phoneNumberId: v("WHATSAPP_PHONE_NUMBER_ID"),
  appSecret: v("WHATSAPP_APP_SECRET"),
  verifyToken: v("WHATSAPP_VERIFY_TOKEN"),
  apiVersion: v("WHATSAPP_API_VERSION") || "v23.0",
  apiBase: (v("WHATSAPP_API_BASE") || "https://graph.facebook.com").replace(/\/+$/, ""),
  templateRequest: v("WHATSAPP_TEMPLATE_REQUEST") || "t4_signature_request",
  templateReminder: v("WHATSAPP_TEMPLATE_REMINDER") || "t4_signature_reminder",
  templateLang: v("WHATSAPP_TEMPLATE_LANG") || "he",
  /** Name of an optional template that has a DOCUMENT header, used when a form file exists. */
  templateRequestWithDocument: v("WHATSAPP_TEMPLATE_REQUEST_DOC"),
});

export const smtpConfig = () => {
  const user = v("SMTP_USER");
  return {
    host: v("SMTP_HOST") || "smtp.gmail.com",
    port: Number(v("SMTP_PORT") || "465"),
    user,
    pass: v("SMTP_PASS"),
    from: v("EMAIL_FROM") || user,
  };
};

export const imapConfig = () => {
  const smtp = smtpConfig();
  return {
    host: v("IMAP_HOST") || "imap.gmail.com",
    port: Number(v("IMAP_PORT") || "993"),
    user: v("IMAP_USER") || smtp.user,
    pass: v("IMAP_PASS") || smtp.pass,
    mailbox: v("IMAP_MAILBOX") || "INBOX",
  };
};

export const supabaseConfig = () => ({
  url: v("SUPABASE_URL").replace(/\/+$/, ""),
  serviceRoleKey: v("SUPABASE_SERVICE_ROLE_KEY"),
  bucket: v("SUPABASE_BUCKET") || "tofes4-files",
});

export const anthropicConfig = () => ({
  apiKey: v("ANTHROPIC_API_KEY"),
  model: v("ANTHROPIC_MODEL") || "claude-opus-5",
});

export function isWhatsAppConfigured(): boolean {
  const c = whatsappConfig();
  return Boolean(c.token && c.phoneNumberId);
}

export function isWhatsAppWebhookConfigured(): boolean {
  const c = whatsappConfig();
  return Boolean(c.appSecret && c.verifyToken);
}

export function isSmtpConfigured(): boolean {
  const c = smtpConfig();
  return Boolean(c.host && c.user && c.pass);
}

export function isImapConfigured(): boolean {
  const c = imapConfig();
  return Boolean(c.host && c.user && c.pass);
}

export function isSupabaseStorage(): boolean {
  const c = supabaseConfig();
  return Boolean(c.url && c.serviceRoleKey);
}

export function isClaudeConfigured(): boolean {
  return Boolean(anthropicConfig().apiKey);
}

export function cronSecret(): string {
  return v("CRON_SECRET");
}

/** Max size of an uploaded / received file. */
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
/** Uploads that go through the app server (not directly to storage) are limited by the host (Vercel: 4.5MB). */
export const MAX_PROXY_UPLOAD_BYTES = 4 * 1024 * 1024;
