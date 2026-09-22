import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { whatsappConfig } from "./config";
import { normalizePhone } from "./phone";

/** Minimal client for the WhatsApp Cloud API (Meta Graph API). */

export class WhatsAppError extends Error {
  constructor(
    message: string,
    public code?: number,
  ) {
    super(message);
    this.name = "WhatsAppError";
  }
}

/** Hebrew explanations for the errors users are most likely to hit. */
const ERROR_HINTS: Record<number, string> = {
  190: "טוקן הגישה של וואטסאפ פג או שגוי (WHATSAPP_TOKEN).",
  131026: "לא ניתן למסור את ההודעה - ייתכן שלמספר אין וואטסאפ.",
  131030: "המספר לא נמצא ברשימת הנמענים המותרים (חשבון בדיקה של Meta).",
  131047: "עברו יותר מ-24 שעות מההודעה האחרונה של הנמען, ולכן אפשר לשלוח רק תבנית מאושרת.",
  132000: "מספר המשתנים לא תואם לתבנית שאושרה ב-Meta.",
  132001: "התבנית לא נמצאה (שם או שפה שגויים, או שעדיין לא אושרה ב-Meta).",
  132012: "הערכים שנשלחו לא תואמים לפורמט התבנית.",
  131056: "נשלחו יותר מדי הודעות לאותו מספר בזמן קצר.",
};

export function explainWhatsAppError(err: unknown): string {
  if (err instanceof WhatsAppError) {
    const hint = err.code ? ERROR_HINTS[err.code] : undefined;
    return hint ? `${hint} (${err.message})` : err.message;
  }
  return err instanceof Error ? err.message : String(err);
}

interface GraphErrorBody {
  error?: { message?: string; code?: number; error_user_msg?: string; error_data?: { details?: string } };
}

async function graph<T>(path: string, init: { method: string; json?: unknown }): Promise<T> {
  const c = whatsappConfig();
  const res = await fetch(`${c.apiBase}/${c.apiVersion}/${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${c.token}`,
      ...(init.json !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const data = (await res.json().catch(() => ({}))) as T & GraphErrorBody;
  if (!res.ok || data.error) {
    const e = data.error;
    const detail = e?.error_data?.details;
    const message = [e?.error_user_msg || e?.message || `HTTP ${res.status}`, detail].filter(Boolean).join(" - ");
    throw new WhatsAppError(message, e?.code);
  }
  return data;
}

/** Template parameters may not contain new lines, tabs or long runs of spaces. */
function cleanParam(text: string): string {
  return text.replace(/[\r\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim() || "-";
}

interface SendResponse {
  messages?: { id: string }[];
}

export async function sendTemplate(
  to: string,
  templateName: string,
  bodyParams: string[],
  documentHeader?: { link: string; filename: string },
): Promise<string> {
  const c = whatsappConfig();
  const components: unknown[] = [];
  if (documentHeader) {
    components.push({
      type: "header",
      parameters: [{ type: "document", document: { link: documentHeader.link, filename: documentHeader.filename } }],
    });
  }
  components.push({
    type: "body",
    parameters: bodyParams.map((text) => ({ type: "text", text: cleanParam(text) })),
  });
  const data = await graph<SendResponse>(`${c.phoneNumberId}/messages`, {
    method: "POST",
    json: {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: normalizePhone(to),
      type: "template",
      template: { name: templateName, language: { code: c.templateLang }, components },
    },
  });
  return data.messages?.[0]?.id ?? "";
}

/** Free text. Only delivered within 24 hours of the recipient's last message. */
export async function sendText(to: string, body: string): Promise<string> {
  const c = whatsappConfig();
  const data = await graph<SendResponse>(`${c.phoneNumberId}/messages`, {
    method: "POST",
    json: {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: normalizePhone(to),
      type: "text",
      text: { body, preview_url: false },
    },
  });
  return data.messages?.[0]?.id ?? "";
}

export async function downloadMedia(mediaId: string): Promise<{ data: Buffer; contentType: string }> {
  const c = whatsappConfig();
  const meta = await graph<{ url?: string; mime_type?: string }>(encodeURIComponent(mediaId), { method: "GET" });
  if (!meta.url) throw new WhatsAppError("Media URL missing");
  const res = await fetch(meta.url, {
    headers: { Authorization: `Bearer ${c.token}` },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new WhatsAppError(`Media download failed: HTTP ${res.status}`);
  return {
    data: Buffer.from(await res.arrayBuffer()),
    contentType: meta.mime_type || res.headers.get("content-type") || "application/octet-stream",
  };
}

/** Checks the X-Hub-Signature-256 header Meta adds to webhook calls. */
export function verifySignature(rawBody: string, header: string | null): boolean {
  const secret = whatsappConfig().appSecret;
  if (!secret || !header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest();
  const given = Buffer.from(header.slice("sha256=".length), "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export interface InboundMedia {
  id: string;
  mimeType: string;
  filename: string;
  caption: string;
}

export interface InboundMessage {
  id: string;
  from: string;
  profileName: string;
  type: string;
  text: string;
  media: InboundMedia | null;
}

export interface StatusUpdate {
  id: string;
  status: string;
  recipient: string;
  error: string;
}

interface WebhookPayload {
  entry?: {
    changes?: {
      value?: {
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: Record<string, unknown>[];
        statuses?: {
          id?: string;
          status?: string;
          recipient_id?: string;
          errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[];
        }[];
      };
    }[];
  }[];
}

const MEDIA_TYPES = ["document", "image", "video", "audio", "sticker"] as const;

export function parseWebhook(payload: unknown): { messages: InboundMessage[]; statuses: StatusUpdate[] } {
  const messages: InboundMessage[] = [];
  const statuses: StatusUpdate[] = [];
  const body = payload as WebhookPayload;
  for (const entry of body?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value ?? {};
      const names = new Map<string, string>();
      for (const contact of value.contacts ?? []) {
        if (contact.wa_id) names.set(contact.wa_id, contact.profile?.name ?? "");
      }
      for (const m of value.messages ?? []) {
        const type = String(m.type ?? "");
        const from = String(m.from ?? "");
        let media: InboundMedia | null = null;
        if ((MEDIA_TYPES as readonly string[]).includes(type)) {
          const obj = (m[type] ?? {}) as Record<string, unknown>;
          if (obj.id) {
            media = {
              id: String(obj.id),
              mimeType: String(obj.mime_type ?? ""),
              filename: String(obj.filename ?? ""),
              caption: String(obj.caption ?? ""),
            };
          }
        }
        const text = type === "text" ? String((m.text as { body?: string } | undefined)?.body ?? "") : "";
        messages.push({ id: String(m.id ?? ""), from, profileName: names.get(from) ?? "", type, text, media });
      }
      for (const s of value.statuses ?? []) {
        const err = s.errors?.[0];
        statuses.push({
          id: s.id ?? "",
          status: s.status ?? "",
          recipient: s.recipient_id ?? "",
          error: err
            ? [err.code ? ERROR_HINTS[err.code] : "", err.title || err.message, err.error_data?.details]
                .filter(Boolean)
                .join(" - ")
            : "",
        });
      }
    }
  }
  return { messages, statuses };
}
