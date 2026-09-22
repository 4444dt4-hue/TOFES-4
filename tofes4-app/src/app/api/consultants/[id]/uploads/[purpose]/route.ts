import { NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { isPurpose, loadConsultantRow, ownerUploadPrefix } from "@/lib/owner-upload";
import { initUpload, uploadInitSchema } from "@/lib/uploads";

export async function POST(request: Request, ctx: RouteContext<"/api/consultants/[id]/uploads/[purpose]">) {
  if (!(await isLoggedIn())) return NextResponse.json({ ok: false, error: "נדרשת כניסה" }, { status: 401 });
  const { id, purpose } = await ctx.params;
  if (!isPurpose(purpose) || !(await loadConsultantRow(id))) {
    return NextResponse.json({ ok: false, error: "לא נמצא" }, { status: 404 });
  }
  const parsed = uploadInitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "בקשה לא תקינה" }, { status: 400 });
  return NextResponse.json(await initUpload(ownerUploadPrefix(purpose, id), parsed.data));
}
