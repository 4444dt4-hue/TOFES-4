import { consultantForUpload } from "@/lib/public-upload";
import { serveStoredFile } from "@/lib/serve-file";
import { ensureFormFile } from "@/lib/workflow";

/** The blank form the consultant needs to sign. */
export async function GET(_request: Request, ctx: RouteContext<"/api/public/[token]/form">) {
  const { token } = await ctx.params;
  const row = await consultantForUpload(token);
  if (!row) return new Response("הקישור אינו בתוקף", { status: 404 });
  const form = await ensureFormFile(row.consultant);
  if (form) return serveStoredFile(form.key, form.name);
  if (row.consultant.formUrl) return Response.redirect(row.consultant.formUrl, 302);
  return new Response("לא צורף טופס", { status: 404 });
}
