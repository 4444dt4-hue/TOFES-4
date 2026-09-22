import { isCronRequest } from "@/lib/cron-auth";
import { syncInbox } from "@/lib/inbound";
import { sendDailyDigest } from "@/lib/notify";

export const maxDuration = 120;

/** Once a day (vercel.json): check the mailbox, then email the owner a summary of what is waiting. */
export async function GET(request: Request) {
  if (!isCronRequest(request)) return new Response("Unauthorized", { status: 401 });
  const inbox = await syncInbox();
  const digest = await sendDailyDigest().catch((err: unknown) => ({ sent: false, reason: String(err) }));
  return Response.json({ inbox, digest });
}
