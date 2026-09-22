import { NextResponse } from "next/server";
import { z } from "zod";
import { safeContentType } from "@/lib/file-types";
import { consultantForUpload, recordPublicUpload, uploadPrefix } from "@/lib/public-upload";
import { completeUpload, uploadCompleteSchema } from "@/lib/uploads";

const bodySchema = uploadCompleteSchema.extend({ note: z.string().max(1000).default("") });

/** Step 2 of a direct upload: the file is in storage, record it. */
export async function POST(request: Request, ctx: RouteContext<"/api/public/[token]/upload/complete">) {
  const { token } = await ctx.params;
  const row = await consultantForUpload(token);
  if (!row) return NextResponse.json({ ok: false, error: "הקישור אינו בתוקף" }, { status: 404 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "בקשה לא תקינה" }, { status: 400 });
  const done = await completeUpload(uploadPrefix(row.consultant.id), parsed.data);
  if (!done.ok) return NextResponse.json(done, { status: 400 });
  await recordPublicUpload(row, {
    key: done.key,
    fileName: parsed.data.fileName,
    contentType: safeContentType(parsed.data.fileName, parsed.data.contentType),
    size: parsed.data.size,
    note: parsed.data.note,
  });
  return NextResponse.json({ ok: true });
}
