import { after } from "next/server";
import { whatsappConfig } from "@/lib/config";
import { handleWhatsAppWebhook } from "@/lib/inbound";
import { verifySignature } from "@/lib/whatsapp";

export const maxDuration = 60;

/** Meta calls this once, when the webhook is registered in the WhatsApp app settings. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const verifyToken = whatsappConfig().verifyToken;
  if (verifyToken && params.get("hub.mode") === "subscribe" && params.get("hub.verify_token") === verifyToken) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

/** Incoming messages and delivery updates. Answered immediately; the work continues in the background. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get("x-hub-signature-256"))) {
    return new Response("Invalid signature", { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  after(async () => {
    try {
      await handleWhatsAppWebhook(payload);
    } catch (err) {
      console.error("[whatsapp] webhook handling failed", err);
    }
  });
  return new Response("ok", { status: 200 });
}
