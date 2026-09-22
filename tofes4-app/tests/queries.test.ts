import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { emptyProfile } from "@/lib/research/schema";

beforeAll(() => {
  process.env.PGLITE_DIR = "memory";
});

describe("list queries", () => {
  it("count checklist items and new files per consultant, and projects per authority", async () => {
    const [{ getDb }, schema, workflow, data] = await Promise.all([
      import("@/lib/db"),
      import("@/lib/db/schema"),
      import("@/lib/workflow"),
      import("@/lib/data"),
    ]);
    const db = await getDb();
    const [authority] = await db.insert(schema.authorities).values({ name: "רשות", profile: emptyProfile() }).returning();
    const [project] = await db.insert(schema.projects).values({ name: "פ", authorityId: authority.id }).returning();
    await db.insert(schema.projects).values({ name: "פ2", authorityId: authority.id });
    const a = await workflow.createConsultant(project.id, { role: "א", checklist: ["1", "2", "3"] });
    const b = await workflow.createConsultant(project.id, { role: "ב", checklist: ["1"] });
    const [first] = await db.select().from(schema.checklistItems).where(eq(schema.checklistItems.consultantId, a)).limit(1);
    await db.update(schema.checklistItems).set({ done: true }).where(eq(schema.checklistItems.id, first.id));
    await workflow.registerReceivedFile({ consultantId: b, key: "k", fileName: "f.pdf", contentType: "application/pdf", size: 1, source: "upload", match: "token" });

    const rows = await data.listConsultants(project.id);
    expect(rows.map((r) => [r.role, r.checklistTotal, r.checklistDone, r.newFiles])).toEqual([
      ["א", 3, 1, 0],
      ["ב", 1, 0, 1],
    ]);
    const forProjects = await data.listConsultantsForProjects([project.id]);
    expect(forProjects.map((r) => r.checklistTotal)).toEqual([3, 1]);

    const authorities = await data.listAuthorities();
    expect(authorities.find((x) => x.id === authority.id)?.projectCount).toBe(2);
  });
});
