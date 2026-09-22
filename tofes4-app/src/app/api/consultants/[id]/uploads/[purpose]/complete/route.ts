import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isLoggedIn } from "@/lib/auth";
import { safeContentType } from "@/lib/file-types";
import { isPurpose, loadConsultantRow, ownerUploadPrefix, recordOwnerUpload } from "@/lib/owner-upload";
import { completeUpload, uploadCompleteSchema } from "@/lib/uploads";

export async function POST(request: Request, ctx: RouteContext<"/api/consultants/[id]/uploads/[purpose]/complete">) {
  if (!(await isLoggedIn())) return NextResponse.json({ ok: false, error: "נדרשת כניסה" }, { status: 401 });
  const { id, purpose } = await ctx.params;
  const consultant = await loadConsultantRow(id);
  if (!isPurpose(purpose) || !consultant) return NextResponse.json({ ok: false, error: "לא נמצא" }, { status: 404 });
  const parsed = uploadCompleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "בקשה לא תקינה" }, { status: 400 });
  const done = await completeUpload(ownerUploadPrefix(purpose, id), parsed.data);
  if (!done.ok) return NextResponse.json(done, { status: 400 });
  await recordOwnerUpload(purpose, id, {
    key: done.key,
    fileName: parsed.data.fileName,
    contentType: safeContentType(parsed.data.fileName, parsed.data.contentType),
    size: parsed.data.size,
  });
  revalidatePath(`/projects/${consultant.projectId}/consultants/${id}`);
  revalidatePath(`/projects/${consultant.projectId}`);
  return NextResponse.json({ ok: true });
}
