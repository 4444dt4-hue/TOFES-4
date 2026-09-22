import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { anthropicConfig, isClaudeConfigured } from "../config";
import { getDb } from "../db";
import { authorities, researchRuns, type ResearchRun } from "../db/schema";
import { UserError } from "../errors";
import { normalizeUrl, siteDomain } from "../net";
import { addConsultantsFromTemplates } from "../workflow";
import { researchUserPrompt } from "./prompt";
import { researchResultSchema, type ResearchResult } from "./schema";
import { addUsage, ResearchRefusedError, runResearchTurn, type Effort, type ResearchClient } from "./turn";

/**
 * The research runs as a series of short steps. The page that shows the research calls
 * the step endpoint repeatedly; each call runs one model turn and saves the conversation.
 * This keeps every request well inside serverless time limits.
 */

const STEP_TIMEOUT_MS = 270_000;
const LOCK_SECONDS = 295;
const MAX_TURNS = 14;
const MAX_FAILURES = 3;

export function researchDomains(url: string, extraDomains: string): string[] {
  const list = [url, ...extraDomains.split(/[\s,]+/)]
    .map((d) => (d.trim() ? siteDomain(d.trim()) : null))
    .filter((d): d is string => Boolean(d));
  return [...new Set(list)].slice(0, 10);
}

export async function startResearch(input: {
  authorityId: string;
  projectId?: string | null;
}): Promise<string> {
  if (!isClaudeConfigured()) throw new UserError("כדי לסרוק אתר רשות צריך להגדיר מפתח API של Claude (ANTHROPIC_API_KEY)");
  const db = await getDb();
  const [authority] = await db.select().from(authorities).where(eq(authorities.id, input.authorityId));
  if (!authority) throw new UserError("הרשות לא נמצאה");
  const url = normalizeUrl(authority.websiteUrl);
  const domains = researchDomains(url, authority.extraDomains);
  if (!url || !domains.length) throw new UserError("יש להזין כתובת אתר תקינה של הרשות");

  const [run] = await db
    .insert(researchRuns)
    .values({
      authorityId: authority.id,
      projectId: input.projectId ?? null,
      url,
      domains,
      conversation: [{ role: "user", content: researchUserPrompt({ url, authorityName: authority.name, domains }) }],
      progress: [`מתחיל לסרוק את ${url}`],
    })
    .returning({ id: researchRuns.id });
  return run.id;
}

export interface StepStatus {
  status: ResearchRun["status"];
  progress: string[];
  error: string | null;
  busy: boolean;
}

function statusOf(run: ResearchRun, busy: boolean): StepStatus {
  return { status: run.status, progress: run.progress, error: run.error, busy };
}

let defaultClient: Anthropic | null = null;
function client(): Anthropic {
  if (!defaultClient) defaultClient = new Anthropic({ apiKey: anthropicConfig().apiKey, maxRetries: 2 });
  return defaultClient;
}

/** Runs one turn of a research run, unless another step is already running it. */
export async function researchStep(runId: string, deps: { client?: ResearchClient } = {}): Promise<StepStatus> {
  const db = await getDb();
  const now = new Date();
  const locked = await db
    .update(researchRuns)
    .set({ lockedUntil: new Date(now.getTime() + LOCK_SECONDS * 1000) })
    .where(
      and(
        eq(researchRuns.id, runId),
        eq(researchRuns.status, "running"),
        or(isNull(researchRuns.lockedUntil), lt(researchRuns.lockedUntil, now)),
      ),
    )
    .returning();

  if (!locked[0]) {
    const [current] = await db.select().from(researchRuns).where(eq(researchRuns.id, runId));
    if (!current) throw new UserError("הסריקה לא נמצאה");
    return statusOf(current, current.status === "running");
  }

  const run = locked[0];
  const pending: string[] = [];
  let flushing: Promise<unknown> = Promise.resolve();
  const flush = () => {
    if (!pending.length) return flushing;
    const lines = pending.splice(0);
    flushing = flushing.then(() =>
      db
        .update(researchRuns)
        .set({ progress: sql`${researchRuns.progress} || ${JSON.stringify(lines)}::jsonb` })
        .where(eq(researchRuns.id, runId)),
    );
    return flushing;
  };

  try {
    if (run.turns >= MAX_TURNS) throw new Error("הסריקה ארכה יותר מדי סבבים");
    // After a timeout, retry with less thinking so the turn fits in the time limit.
    const effort: Effort = run.failures > 0 ? "medium" : "high";
    const outcome = await runResearchTurn(deps.client ?? (client() as unknown as ResearchClient), {
      model: anthropicConfig().model,
      messages: run.conversation as Anthropic.Beta.Messages.BetaMessageParam[],
      domains: run.domains,
      effort,
      timeoutMs: STEP_TIMEOUT_MS,
      onProgress: (line) => {
        pending.push(line);
        void flush();
      },
    });
    await flush();
    const usage = addUsage(run.usage, outcome.usage);

    if (outcome.kind === "done") {
      const [done] = await db
        .update(researchRuns)
        .set({
          status: "done",
          result: outcome.result,
          conversation: [],
          usage: { ...usage },
          turns: run.turns + 1,
          finishedAt: new Date(),
          lockedUntil: null,
          progress: sql`${researchRuns.progress} || ${JSON.stringify(["הסריקה הסתיימה - התוצאות מוכנות לבדיקה"])}::jsonb`,
        })
        .where(eq(researchRuns.id, runId))
        .returning();
      return statusOf(done, false);
    }

    const [next] = await db
      .update(researchRuns)
      .set({ conversation: outcome.messages, usage: { ...usage }, turns: run.turns + 1, lockedUntil: null })
      .where(eq(researchRuns.id, runId))
      .returning();
    return statusOf(next, false);
  } catch (err) {
    await flush().catch(() => {});
    const failures = run.failures + 1;
    const fatal =
      failures >= MAX_FAILURES ||
      err instanceof ResearchRefusedError ||
      err instanceof Anthropic.AuthenticationError ||
      err instanceof Anthropic.PermissionDeniedError ||
      err instanceof Anthropic.BadRequestError ||
      err instanceof Anthropic.NotFoundError;
    const message = explainResearchError(err);
    console.error("[research] step failed", err);
    const [updated] = await db
      .update(researchRuns)
      .set({
        failures,
        lockedUntil: null,
        ...(fatal ? { status: "error" as const, error: message, finishedAt: new Date(), conversation: [] } : {}),
        progress: sql`${researchRuns.progress} || ${JSON.stringify([fatal ? `הסריקה נכשלה: ${message}` : `ניסיון נוסף אחרי תקלה: ${message}`])}::jsonb`,
      })
      .where(eq(researchRuns.id, runId))
      .returning();
    return statusOf(updated, false);
  }
}

function explainResearchError(err: unknown): string {
  if (err instanceof ResearchRefusedError) return "Claude סירב להשלים את הסריקה";
  if (err instanceof Anthropic.AuthenticationError) return "מפתח ה-API של Claude שגוי (ANTHROPIC_API_KEY)";
  if (err instanceof Anthropic.PermissionDeniedError) return "למפתח ה-API של Claude אין הרשאה לפעולה הזו";
  if (err instanceof Anthropic.RateLimitError) return "יותר מדי בקשות ל-Claude כרגע";
  if (err instanceof Anthropic.NotFoundError) return "המודל שהוגדר ב-ANTHROPIC_MODEL לא נמצא";
  if (err instanceof Anthropic.BadRequestError) return `בקשה לא תקינה ל-Claude: ${err.message}`;
  if (err instanceof Anthropic.APIConnectionTimeoutError) return "הסבב לקח יותר מדי זמן";
  if (err instanceof Anthropic.APIError) return `שגיאה מ-Claude (${err.status ?? "?"})`;
  return err instanceof Error ? err.message : String(err);
}

/** Saves the reviewed result as the authority's profile, and optionally adds the consultants to a project. */
export async function approveResearch(
  runId: string,
  edited: ResearchResult,
  applyToProjectId: string | null,
): Promise<{ added: number }> {
  const parsed = researchResultSchema.safeParse(edited);
  if (!parsed.success) throw new UserError("הנתונים שנשלחו אינם תקינים");
  const result = parsed.data;
  const db = await getDb();
  const [run] = await db.select().from(researchRuns).where(eq(researchRuns.id, runId));
  if (!run) throw new UserError("הסריקה לא נמצאה");
  if (run.status !== "done" && run.status !== "approved") throw new UserError("אפשר לאשר רק סריקה שהסתיימה");

  const now = new Date();
  await db
    .update(authorities)
    .set({
      profile: result,
      ...(result.authorityName.trim() ? { name: result.authorityName.trim() } : {}),
      lastResearchAt: run.finishedAt ?? now,
      updatedAt: now,
    })
    .where(eq(authorities.id, run.authorityId));
  await db
    .update(researchRuns)
    .set({ status: "approved", approvedAt: now, result })
    .where(eq(researchRuns.id, runId));

  let added = 0;
  if (applyToProjectId) added = await addConsultantsFromTemplates(applyToProjectId, result.consultants);
  return { added };
}
