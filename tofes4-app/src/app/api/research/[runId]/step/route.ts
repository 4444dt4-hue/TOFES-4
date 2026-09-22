import { NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";
import { researchStep } from "@/lib/research/steps";

// One research step talks to Claude for up to ~4.5 minutes.
export const maxDuration = 300;

export async function POST(_request: Request, ctx: RouteContext<"/api/research/[runId]/step">) {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "נדרשת כניסה" }, { status: 401 });
  const { runId } = await ctx.params;
  try {
    return NextResponse.json(await researchStep(runId));
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 400 });
  }
}
