"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { authorities, consultants, projects, receivedFiles } from "@/lib/db/schema";
import { defaultConsultantTemplates } from "@/lib/default-consultants";
import { errorMessage, UserError } from "@/lib/errors";
import { normalizeUrl, siteDomain } from "@/lib/net";
import { startResearch } from "@/lib/research/steps";
import { emptyProfile } from "@/lib/research/schema";
import { deleteFile } from "@/lib/storage";
import { addConsultantsFromTemplates, fileKeysOfConsultants } from "@/lib/workflow";

export type FormState = { error?: string; ok?: boolean; message?: string } | undefined;

const str = (max = 500) => z.string().trim().max(max).default("");

const projectFields = z.object({
  name: z.string().trim().min(1, "יש להזין שם לפרויקט").max(200),
  address: str(300),
  city: str(100),
  permitNumber: str(100),
  requestNumber: str(100),
  targetDate: z
    .string()
    .trim()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "תאריך לא תקין")
    .default(""),
  notes: str(5000),
});

function formObject(formData: FormData): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") obj[k] = v;
  return obj;
}

export async function createProject(_prev: FormState, formData: FormData): Promise<FormState> {
  await assertUser();
  const raw = formObject(formData);
  const parsed = projectFields.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "נתונים לא תקינים" };
  const data = parsed.data;
  const authorityMode = raw.authorityMode === "new" ? "new" : raw.authorityMode === "existing" ? "existing" : "none";
  const source = raw.source ?? "default";

  let destination = "";
  try {
    const db = await getDb();
    let authorityId: string | null = null;

    if (authorityMode === "existing") {
      authorityId = raw.authorityId || null;
      if (!authorityId) throw new UserError("יש לבחור רשות");
    } else if (authorityMode === "new") {
      const url = normalizeUrl(raw.authorityUrl ?? "");
      const name = (raw.authorityName ?? "").trim() || data.city || (url ? (siteDomain(url) ?? "") : "");
      if (!name && !url) throw new UserError("יש להזין שם או כתובת אתר לרשות");
      if (url && !siteDomain(url)) throw new UserError("כתובת האתר של הרשות אינה תקינה");
      const [created] = await db
        .insert(authorities)
        .values({
          name,
          websiteUrl: url,
          extraDomains: (raw.extraDomains ?? "").trim(),
          profile: emptyProfile(name),
        })
        .returning({ id: authorities.id });
      authorityId = created.id;
    }

    const [project] = await db
      .insert(projects)
      .values({ ...data, targetDate: data.targetDate || null, authorityId })
      .returning({ id: projects.id });

    if (source === "research") {
      if (!authorityId) throw new UserError("כדי לסרוק צריך לבחור רשות עם כתובת אתר");
      const runId = await startResearch({ authorityId, projectId: project.id });
      destination = `/authorities/${authorityId}/research/${runId}`;
    } else {
      if (source === "authority" && authorityId) {
        const [authority] = await db.select().from(authorities).where(eq(authorities.id, authorityId));
        if (authority?.profile.consultants.length) {
          await addConsultantsFromTemplates(project.id, authority.profile.consultants);
        }
      } else if (source === "default") {
        await addConsultantsFromTemplates(project.id, defaultConsultantTemplates());
      }
      destination = `/projects/${project.id}`;
    }
  } catch (err) {
    return { error: errorMessage(err) };
  }
  revalidatePath("/");
  redirect(destination);
}

export async function updateProject(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await assertUser();
  const raw = formObject(formData);
  const parsed = projectFields.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "נתונים לא תקינים" };
  try {
    const db = await getDb();
    const authorityId = raw.authorityId ? raw.authorityId : null;
    await db
      .update(projects)
      .set({ ...parsed.data, targetDate: parsed.data.targetDate || null, authorityId, updatedAt: new Date() })
      .where(eq(projects.id, projectId));
  } catch (err) {
    return { error: errorMessage(err) };
  }
  revalidatePath(`/projects/${projectId}`);
  return { ok: true, message: "הפרטים נשמרו" };
}

export async function setProjectArchived(projectId: string, archived: boolean): Promise<void> {
  await assertUser();
  const db = await getDb();
  await db.update(projects).set({ archived, updatedAt: new Date() }).where(eq(projects.id, projectId));
  revalidatePath("/");
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteProject(projectId: string): Promise<void> {
  await assertUser();
  const db = await getDb();
  const ids = (await db.select({ id: consultants.id }).from(consultants).where(eq(consultants.projectId, projectId))).map(
    (r) => r.id,
  );
  const keys = await fileKeysOfConsultants(ids);
  // Received files are not deleted by the cascade (they would move to the inbox), so remove them first.
  if (ids.length) await db.delete(receivedFiles).where(inArray(receivedFiles.consultantId, ids));
  await db.delete(projects).where(eq(projects.id, projectId));
  await Promise.all(keys.map((k) => deleteFile(k).catch(() => {})));
  revalidatePath("/");
  redirect("/");
}

/** Adds consultants from the authority's approved list or from the general list. */
export async function loadConsultants(
  projectId: string,
  from: "authority" | "default",
): Promise<{ ok: boolean; message: string }> {
  await assertUser();
  try {
    const db = await getDb();
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
    if (!project) throw new UserError("הפרויקט לא נמצא");
    let templates = defaultConsultantTemplates();
    if (from === "authority") {
      if (!project.authorityId) throw new UserError("לפרויקט לא משויכת רשות");
      const [authority] = await db.select().from(authorities).where(eq(authorities.id, project.authorityId));
      templates = authority?.profile.consultants ?? [];
      if (!templates.length) throw new UserError("לרשות עדיין אין רשימת יועצים מאושרת");
    }
    const added = await addConsultantsFromTemplates(projectId, templates);
    revalidatePath(`/projects/${projectId}`);
    return { ok: true, message: added ? `נוספו ${added} יועצים` : "כל היועצים מהרשימה כבר קיימים בפרויקט" };
  } catch (err) {
    return { ok: false, message: errorMessage(err) };
  }
}
