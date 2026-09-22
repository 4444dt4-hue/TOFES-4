import { NextResponse } from "next/server";
import { consultantForUpload, recordPublicUpload, tooManyUploads, uploadPrefix } from "@/lib/public-upload";
import { proxyUpload } from "@/lib/uploads";

/** Upload through the app (local storage, or small files when direct upload failed). */
export async function PUT(request: Request, ctx: RouteContext<"/api/public/[token]/upload/proxy">) {
  const { token } = await ctx.params;
  const row = await consultantForUpload(token);
  if (!row) return NextResponse.json({ ok: false, error: "הקישור אינו בתוקף" }, { status: 404 });
  if (await tooManyUploads(row.consultant.id)) {
    return NextResponse.json({ ok: false, error: "הועלו יותר מדי קבצים היום. נסו שוב מחר." }, { status: 429 });
  }
  const stored = await proxyUpload(uploadPrefix(row.consultant.id), request);
  if (!stored.ok) return NextResponse.json(stored, { status: 400 });
  const note = new URL(request.url).searchParams.get("note") ?? "";
  await recordPublicUpload(row, { ...stored, note });
  return NextResponse.json({ ok: true });
}
