import { isLoggedIn } from "@/lib/auth";
import { getReceivedFile } from "@/lib/data";
import { serveStoredFile } from "@/lib/serve-file";

/** A received (signed) file, for the owner. */
export async function GET(request: Request, ctx: RouteContext<"/api/files/[id]">) {
  if (!(await isLoggedIn())) return new Response("נדרשת כניסה", { status: 401 });
  const { id } = await ctx.params;
  const file = await getReceivedFile(id);
  if (!file) return new Response("לא נמצא", { status: 404 });
  return serveStoredFile(file.fileKey, file.fileName, new URL(request.url).searchParams.has("download"));
}
