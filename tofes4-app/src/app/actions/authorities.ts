"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { authorities, researchRuns } from "@/lib/db/schema";
import { errorMessage, UserError } from "@/lib/errors";
import { normalizeUrl, siteDomain } from "@/lib/net";
import { researchResultSchema, emptyProfile, type ResearchResult } from "@/lib/research/schema";
import { approveResearch, startResearch } from "@/lib/research/steps";

export type FormState = { error?: string; ok?: boolean; message?: string } | undefined;

function readAuthorityForm(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 200);
  const websiteUrl = normalizeUrl(String(formData.get("websiteUrl") ?? "")).slice(0, 500);
  const extraDomains = String(formData.get("extraDomains") ?? "").trim().slice(0, 500);
  if (!name && !websiteUrl) throw new UserError("יש להזין שם או כתובת אתר");
  if (websiteUrl && !siteDomain(websiteUrl)) throw new UserError("כתובת האתר אינה תקינה");
  return { name: name || siteDomain(websiteUrl) || "", websiteUrl, extraDomains };
}

export async function createAuthority(_prev: FormState, formData: FormData): Promise<FormState> {
  await assertUser();
  let destination = "";
  try {
    const data = readAuthorityForm(formData);
    const db = await getDb();
    const [row] = await db
      .insert(authorities)
      .values({ ...data, profile: emptyProfile(data.name) })
      .returning({ id: authorities.id });
    destination = `/authorities/${row.id}`;
    if (formData.get("research") === "on" && data.websiteUrl) {
      const runId = await startResearch({ authorityId: row.id });
      destination = `/authorities/${row.id}/research/${runId}`;
    }
  } catch (err) {
    return { error: errorMessage(err) };
  }
  revalidatePath("/authorities");
  redirect(destination);
}

export async function updateAuthority(authorityId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await assertUser();
  try {
    const data = readAuthorityForm(formData);
    const db = await getDb();
    await db
      .update(authorities)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(authorities.id, authorityId));
  } catch (err) {
    return { error: errorMessage(err) };
  }
  revalidatePath(`/authorities/${authorityId}`);
  return { ok: true, message: "הפרטים נשמרו" };
}

export async function deleteAuthority(authorityId: string): Promise<void> {
  await assertUser();
  const db = await getDb();
  await db.delete(authorities).where(eq(authorities.id, authorityId));
  revalidatePath("/authorities");
  redirect("/authorities");
}

export async function runResearch(authorityId: string, projectId: string | null) {
  await assertUser();
  let runId = "";
  try {
    runId = await startResearch({ authorityId, projectId });
  } catch (err) {
    return { ok: false as const, error: errorMessage(err) };
  }
  redirect(`/authorities/${authorityId}/research/${runId}`);
}

export async function approveResearchRun(runId: string, result: ResearchResult, applyToProjectId: string | null) {
  await assertUser();
  try {
    const { added } = await approveResearch(runId, result, applyToProjectId);
    const db = await getDb();
    const [run] = await db.select().from(researchRuns).where(eq(researchRuns.id, runId));
    revalidatePath(`/authorities/${run?.authorityId}`);
    if (applyToProjectId) revalidatePath(`/projects/${applyToProjectId}`);
    return { ok: true as const, added, authorityId: run?.authorityId ?? "" };
  } catch (err) {
    return { ok: false as const, error: errorMessage(err) };
  }
}

export async function discardResearchRun(runId: string) {
  await assertUser();
  const db = await getDb();
  const [run] = await db
    .update(researchRuns)
    .set({ status: "discarded", conversation: [], lockedUntil: null, finishedAt: new Date() })
    .where(eq(researchRuns.id, runId))
    .returning();
  if (run) {
    revalidatePath(`/authorities/${run.authorityId}`);
    redirect(`/authorities/${run.authorityId}`);
  }
}

/** Saves a profile edited by hand on the authority page. */
export async function saveAuthorityProfile(authorityId: string, profile: ResearchResult) {
  await assertUser();
  const parsed = researchResultSchema.safeParse(profile);
  if (!parsed.success) return { ok: false as const, error: "הנתונים שנשלחו אינם תקינים" };
  const db = await getDb();
  await db
    .update(authorities)
    .set({ profile: parsed.data, updatedAt: new Date() })
    .where(eq(authorities.id, authorityId));
  revalidatePath(`/authorities/${authorityId}`);
  return { ok: true as const };
}
