import { isLoggedIn } from "@/lib/auth";
import { loadConsultantRow } from "@/lib/owner-upload";
import { serveStoredFile } from "@/lib/serve-file";
import { ensureFormFile } from "@/lib/workflow";

export async function GET(request: Request, ctx: RouteContext<"/api/consultants/[id]/form">) {
  if (!(await isLoggedIn())) return new Response("נדרשת כניסה", { status: 401 });
  const { id } = await ctx.params;
  const consultant = await loadConsultantRow(id);
  if (!consultant) return new Response("לא נמצא", { status: 404 });
  const form = await ensureFormFile(consultant);
  if (form) return serveStoredFile(form.key, form.name, new URL(request.url).searchParams.has("download"));
  if (consultant.formUrl) return Response.redirect(consultant.formUrl, 302);
  return new Response("לא צורף טופס", { status: 404 });
}
