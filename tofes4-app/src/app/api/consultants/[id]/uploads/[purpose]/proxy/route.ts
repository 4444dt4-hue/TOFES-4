import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isLoggedIn } from "@/lib/auth";
import { isPurpose, loadConsultantRow, ownerUploadPrefix, recordOwnerUpload } from "@/lib/owner-upload";
import { proxyUpload } from "@/lib/uploads";

export async function PUT(request: Request, ctx: RouteContext<"/api/consultants/[id]/uploads/[purpose]/proxy">) {
  if (!(await isLoggedIn())) return NextResponse.json({ ok: false, error: "נדרשת כניסה" }, { status: 401 });
  const { id, purpose } = await ctx.params;
  const consultant = await loadConsultantRow(id);
  if (!isPurpose(purpose) || !consultant) return NextResponse.json({ ok: false, error: "לא נמצא" }, { status: 404 });
  const stored = await proxyUpload(ownerUploadPrefix(purpose, id), request);
  if (!stored.ok) return NextResponse.json(stored, { status: 400 });
  await recordOwnerUpload(purpose, id, stored);
  revalidatePath(`/projects/${consultant.projectId}/consultants/${id}`);
  revalidatePath(`/projects/${consultant.projectId}`);
  return NextResponse.json({ ok: true });
}
