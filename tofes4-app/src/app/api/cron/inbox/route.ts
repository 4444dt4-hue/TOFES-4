import { isCronRequest } from "@/lib/cron-auth";
import { syncInbox } from "@/lib/inbound";

export const maxDuration = 120;

/** Mailbox check only. Can be called often by an external scheduler (e.g. every 15 minutes). */
export async function GET(request: Request) {
  if (!isCronRequest(request)) return new Response("Unauthorized", { status: 401 });
  return Response.json(await syncInbox());
}
