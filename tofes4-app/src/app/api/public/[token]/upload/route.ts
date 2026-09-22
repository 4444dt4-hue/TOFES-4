import { NextResponse } from "next/server";
import { consultantForUpload, tooManyUploads, uploadPrefix } from "@/lib/public-upload";
import { initUpload, uploadInitSchema } from "@/lib/uploads";

/** Step 1 of an upload from the consultant's link: where to send the file. */
export async function POST(request: Request, ctx: RouteContext<"/api/public/[token]/upload">) {
  const { token } = await ctx.params;
  const row = await consultantForUpload(token);
  if (!row) return NextResponse.json({ ok: false, error: "הקישור אינו בתוקף" }, { status: 404 });
  if (await tooManyUploads(row.consultant.id)) {
    return NextResponse.json({ ok: false, error: "הועלו יותר מדי קבצים היום. נסו שוב מחר." }, { status: 429 });
  }
  const parsed = uploadInitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "בקשה לא תקינה" }, { status: 400 });
  return NextResponse.json(await initUpload(uploadPrefix(row.consultant.id), parsed.data));
}
