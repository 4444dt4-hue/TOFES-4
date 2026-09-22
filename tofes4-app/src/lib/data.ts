import "server-only";
import { and, asc, desc, eq, getTableColumns, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { getDb } from "./db";
import {
  authorities,
  checklistItems,
  consultants,
  events,
  projects,
  receivedFiles,
  researchRuns,
  settings,
  type Authority,
  type ChecklistItem,
  type Consultant,
  type Project,
  type ReceivedFile,
  type Settings,
} from "./db/schema";
import { DAY_MS } from "./progress";

/** Read queries used by pages and workflows. */

export async function getSettings(): Promise<Settings> {
  const db = await getDb();
  const rows = await db.select().from(settings).where(eq(settings.id, 1));
  if (rows[0]) return rows[0];
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing();
  const created = await db.select().from(settings).where(eq(settings.id, 1));
  return created[0];
}

export type ConsultantRow = Consultant & {
  checklistTotal: number;
  checklistDone: number;
  newFiles: number;
};

// Correlated subqueries are written with explicit table names: in a single-table select
// Drizzle renders columns unqualified, which inside a subquery would bind to the inner table.
function consultantRowColumns() {
  return {
    ...getTableColumns(consultants),
    checklistTotal: sql<number>`(select count(*) from "checklist_items" ci where ci."consultant_id" = "consultants"."id")`.mapWith(
      Number,
    ),
    checklistDone: sql<number>`(select count(*) from "checklist_items" ci where ci."consultant_id" = "consultants"."id" and ci."done")`.mapWith(
      Number,
    ),
    newFiles: sql<number>`(select count(*) from "received_files" rf where rf."consultant_id" = "consultants"."id" and rf."status" = 'new')`.mapWith(
      Number,
    ),
  };
}

export async function listConsultants(projectId: string): Promise<ConsultantRow[]> {
  const db = await getDb();
  return db
    .select(consultantRowColumns())
    .from(consultants)
    .where(eq(consultants.projectId, projectId))
    .orderBy(asc(consultants.position), asc(consultants.createdAt));
}

export async function listConsultantsForProjects(projectIds: string[]): Promise<ConsultantRow[]> {
  if (!projectIds.length) return [];
  const db = await getDb();
  return db
    .select(consultantRowColumns())
    .from(consultants)
    .where(inArray(consultants.projectId, projectIds))
    .orderBy(asc(consultants.position), asc(consultants.createdAt));
}

export type ProjectRow = Project & { authorityName: string | null };

export async function listProjects(includeArchived = false): Promise<ProjectRow[]> {
  const db = await getDb();
  return db
    .select({ ...getTableColumns(projects), authorityName: authorities.name })
    .from(projects)
    .leftJoin(authorities, eq(projects.authorityId, authorities.id))
    .where(includeArchived ? undefined : eq(projects.archived, false))
    .orderBy(desc(projects.createdAt));
}

export async function getProject(id: string): Promise<(Project & { authority: Authority | null }) | null> {
  const db = await getDb();
  const rows = await db
    .select({ project: projects, authority: authorities })
    .from(projects)
    .leftJoin(authorities, eq(projects.authorityId, authorities.id))
    .where(eq(projects.id, id));
  if (!rows[0]) return null;
  return { ...rows[0].project, authority: rows[0].authority };
}

export async function getConsultantDetail(id: string) {
  const db = await getDb();
  const rows = await db
    .select({ consultant: consultants, project: projects })
    .from(consultants)
    .innerJoin(projects, eq(consultants.projectId, projects.id))
    .where(eq(consultants.id, id));
  if (!rows[0]) return null;
  const [items, files, history] = await Promise.all([
    db
      .select()
      .from(checklistItems)
      .where(eq(checklistItems.consultantId, id))
      .orderBy(asc(checklistItems.position), asc(checklistItems.createdAt)),
    db.select().from(receivedFiles).where(eq(receivedFiles.consultantId, id)).orderBy(desc(receivedFiles.receivedAt)),
    db.select().from(events).where(eq(events.consultantId, id)).orderBy(desc(events.createdAt)).limit(100),
  ]);
  return { consultant: rows[0].consultant, project: rows[0].project, items, files, history };
}

export async function getConsultantByToken(token: string) {
  if (!token || token.length < 16) return null;
  const db = await getDb();
  const rows = await db
    .select({ consultant: consultants, project: projects })
    .from(consultants)
    .innerJoin(projects, eq(consultants.projectId, projects.id))
    .where(eq(consultants.token, token));
  return rows[0] ?? null;
}

export async function getChecklist(consultantId: string): Promise<ChecklistItem[]> {
  const db = await getDb();
  return db
    .select()
    .from(checklistItems)
    .where(eq(checklistItems.consultantId, consultantId))
    .orderBy(asc(checklistItems.position), asc(checklistItems.createdAt));
}

export async function listProjectEvents(projectId: string, limit = 50) {
  const db = await getDb();
  return db
    .select({ ...getTableColumns(events), consultantRole: consultants.role, consultantName: consultants.name })
    .from(events)
    .leftJoin(consultants, eq(events.consultantId, consultants.id))
    .where(eq(events.projectId, projectId))
    .orderBy(desc(events.createdAt))
    .limit(limit);
}

export type AuthorityRow = Authority & { projectCount: number };

export async function listAuthorities(): Promise<AuthorityRow[]> {
  const db = await getDb();
  return db
    .select({
      ...getTableColumns(authorities),
      projectCount: sql<number>`(select count(*) from "projects" p where p."authority_id" = "authorities"."id")`.mapWith(Number),
    })
    .from(authorities)
    .orderBy(asc(authorities.name));
}

export async function getAuthority(id: string): Promise<Authority | null> {
  const db = await getDb();
  const rows = await db.select().from(authorities).where(eq(authorities.id, id));
  return rows[0] ?? null;
}

export async function listAuthorityProjects(authorityId: string): Promise<Project[]> {
  const db = await getDb();
  return db
    .select()
    .from(projects)
    .where(and(eq(projects.authorityId, authorityId), eq(projects.archived, false)))
    .orderBy(desc(projects.createdAt));
}

export async function listResearchRuns(authorityId: string) {
  const db = await getDb();
  return db
    .select({
      id: researchRuns.id,
      url: researchRuns.url,
      status: researchRuns.status,
      startedAt: researchRuns.startedAt,
      finishedAt: researchRuns.finishedAt,
      approvedAt: researchRuns.approvedAt,
      error: researchRuns.error,
      projectId: researchRuns.projectId,
    })
    .from(researchRuns)
    .where(eq(researchRuns.authorityId, authorityId))
    .orderBy(desc(researchRuns.startedAt))
    .limit(20);
}

export async function getResearchRun(id: string) {
  const db = await getDb();
  const rows = await db.select().from(researchRuns).where(eq(researchRuns.id, id));
  return rows[0] ?? null;
}

export type FileWithContext = ReceivedFile & {
  consultantRole: string | null;
  consultantName: string | null;
  projectId: string | null;
  projectName: string | null;
};

const fileWithContextColumns = {
  ...getTableColumns(receivedFiles),
  consultantRole: consultants.role,
  consultantName: consultants.name,
  projectId: projects.id,
  projectName: projects.name,
};

/** Files that arrived but were not matched to a consultant. */
export async function listUnassignedFiles(): Promise<FileWithContext[]> {
  const db = await getDb();
  return db
    .select(fileWithContextColumns)
    .from(receivedFiles)
    .leftJoin(consultants, eq(receivedFiles.consultantId, consultants.id))
    .leftJoin(projects, eq(consultants.projectId, projects.id))
    .where(and(isNull(receivedFiles.consultantId), ne(receivedFiles.status, "rejected")))
    .orderBy(desc(receivedFiles.receivedAt));
}

/** Files attached to a consultant that the user has not reviewed yet. */
export async function listFilesAwaitingReview(): Promise<FileWithContext[]> {
  const db = await getDb();
  return db
    .select(fileWithContextColumns)
    .from(receivedFiles)
    .innerJoin(consultants, eq(receivedFiles.consultantId, consultants.id))
    .innerJoin(projects, eq(consultants.projectId, projects.id))
    .where(and(eq(receivedFiles.status, "new"), eq(projects.archived, false)))
    .orderBy(desc(receivedFiles.receivedAt));
}

export type OverdueRow = Consultant & { projectName: string };

/** Requests that were sent and have not been answered within the reminder window. */
export async function listOverdue(reminderAfterDays: number, now = new Date()): Promise<OverdueRow[]> {
  const db = await getDb();
  const cutoff = new Date(now.getTime() - reminderAfterDays * DAY_MS);
  return db
    .select({ ...getTableColumns(consultants), projectName: projects.name })
    .from(consultants)
    .innerJoin(projects, eq(consultants.projectId, projects.id))
    .where(
      and(
        eq(consultants.status, "sent"),
        lt(consultants.lastSentAt, cutoff),
        eq(projects.archived, false),
      ),
    )
    .orderBy(asc(consultants.lastSentAt));
}

/** Consultants a received file can be assigned to (all consultants of active projects). */
export async function listAssignableConsultants() {
  const db = await getDb();
  return db
    .select({
      id: consultants.id,
      role: consultants.role,
      name: consultants.name,
      status: consultants.status,
      projectId: projects.id,
      projectName: projects.name,
    })
    .from(consultants)
    .innerJoin(projects, eq(consultants.projectId, projects.id))
    .where(eq(projects.archived, false))
    .orderBy(asc(projects.name), asc(consultants.position));
}

export async function getReceivedFile(id: string): Promise<ReceivedFile | null> {
  const db = await getDb();
  const rows = await db.select().from(receivedFiles).where(eq(receivedFiles.id, id));
  return rows[0] ?? null;
}
