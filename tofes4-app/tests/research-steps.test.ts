import type Anthropic from "@anthropic-ai/sdk";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { SUBMIT_TOOL_NAME } from "@/lib/research/prompt";
import { emptyProfile, type ResearchResult } from "@/lib/research/schema";
import type { ResearchClient } from "@/lib/research/turn";

type Block = Anthropic.Beta.Messages.BetaContentBlock;

beforeAll(() => {
  Object.assign(process.env, { PGLITE_DIR: "memory", ANTHROPIC_API_KEY: "test-key", ANTHROPIC_MODEL: "claude-opus-5" });
});

function result(): ResearchResult {
  return {
    ...emptyProfile("עיריית חיפה"),
    summary: "תקציר",
    department: { name: "מינהל הנדסה", address: "חסן שוקרי 14", receptionHours: "א׳-ה׳ 8:00-12:00", phone: "04-8356789", email: "handasa@haifa.muni.il", website: "https://www.haifa.muni.il/handasa", notes: "" },
    contacts: [
      { name: "משה לוי", role: "מפקח בנייה", department: "פיקוח", phone: "", mobile: "052-5550000", email: "", receptionHours: "", area: "הדר", isForm4Contact: false, isBuildingInspector: true, notes: "", sourceUrl: "https://www.haifa.muni.il/c" },
    ],
    consultants: [
      { role: "יועץ בטיחות אש", formTitle: "אישור יועץ בטיחות", formUrl: "https://www.haifa.muni.il/f.pdf", checklist: ["בוצעה בדיקת מערכות גילוי", "התקבל אישור כבאות"], basis: "website", notes: "", sourceUrl: "https://www.haifa.muni.il/r" },
      { role: "מודד מוסמך", formTitle: "מפת מדידה לאכלוס", formUrl: "", checklist: ["בוצעה מדידה"], basis: "general", notes: "", sourceUrl: "" },
    ],
  };
}

function scripted(responses: { content: Block[]; stop_reason: string }[]): ResearchClient {
  return {
    beta: {
      messages: {
        stream() {
          const next = responses.shift();
          if (!next) throw new Error("unexpected call");
          const listeners: ((b: Block) => void)[] = [];
          return {
            on(_e: "contentBlock", l: (b: Block) => void) {
              listeners.push(l);
              return this;
            },
            async finalMessage() {
              next.content.forEach((b) => listeners.forEach((l) => l(b)));
              return { content: next.content, stop_reason: next.stop_reason, usage: { input_tokens: 10, output_tokens: 5 } } as unknown as Anthropic.Beta.Messages.BetaMessage;
            },
          };
        },
      },
    },
  };
}

describe("research steps", () => {
  it("runs turn by turn, then approval saves the profile and creates the project's consultants", async () => {
    const [{ getDb }, schema, steps] = await Promise.all([import("@/lib/db"), import("@/lib/db/schema"), import("@/lib/research/steps")]);
    const db = await getDb();
    const [authority] = await db
      .insert(schema.authorities)
      .values({ name: "חיפה", websiteUrl: "https://www.haifa.muni.il", extraDomains: "haifa-vaada.co.il", profile: emptyProfile("חיפה") })
      .returning();
    const [project] = await db.insert(schema.projects).values({ name: "פרויקט", authorityId: authority.id }).returning();

    const runId = await steps.startResearch({ authorityId: authority.id, projectId: project.id });
    const [run] = await db.select().from(schema.researchRuns).where(eq(schema.researchRuns.id, runId));
    expect(run.domains).toEqual(["haifa.muni.il", "haifa-vaada.co.il"]);
    expect(run.status).toBe("running");

    const client = scripted([
      {
        content: [{ type: "server_tool_use", id: "s1", name: "web_fetch", input: { url: "https://www.haifa.muni.il/handasa" } } as unknown as Block],
        stop_reason: "pause_turn",
      },
      { content: [{ type: "tool_use", id: "t1", name: SUBMIT_TOOL_NAME, input: result() } as unknown as Block], stop_reason: "tool_use" },
    ]);

    const first = await steps.researchStep(runId, { client });
    expect(first.status).toBe("running");
    expect(first.progress.some((l) => l.includes("https://www.haifa.muni.il/handasa"))).toBe(true);
    const [mid] = await db.select().from(schema.researchRuns).where(eq(schema.researchRuns.id, runId));
    expect(mid.conversation).toHaveLength(2);
    expect(mid.lockedUntil).toBeNull();

    const second = await steps.researchStep(runId, { client });
    expect(second.status).toBe("done");
    const [done] = await db.select().from(schema.researchRuns).where(eq(schema.researchRuns.id, runId));
    expect(done.result?.consultants).toHaveLength(2);
    expect(done.conversation).toEqual([]);
    expect(done.usage).toMatchObject({ input_tokens: 20, output_tokens: 10 });

    // Nothing is saved to the authority until the user approves.
    const [before] = await db.select().from(schema.authorities).where(eq(schema.authorities.id, authority.id));
    expect(before.profile.contacts).toHaveLength(0);

    const edited = { ...result(), consultants: result().consultants.slice(0, 1) };
    const { added } = await steps.approveResearch(runId, edited, project.id);
    expect(added).toBe(1);
    const [after] = await db.select().from(schema.authorities).where(eq(schema.authorities.id, authority.id));
    expect(after.name).toBe("עיריית חיפה");
    expect(after.profile.contacts[0].name).toBe("משה לוי");
    const consultants = await db.select().from(schema.consultants).where(eq(schema.consultants.projectId, project.id));
    expect(consultants.map((c) => [c.role, c.formUrl])).toEqual([["יועץ בטיחות אש", "https://www.haifa.muni.il/f.pdf"]]);
    const items = await db.select().from(schema.checklistItems).where(eq(schema.checklistItems.consultantId, consultants[0].id));
    expect(items.map((i) => i.text)).toEqual(["בוצעה בדיקת מערכות גילוי", "התקבל אישור כבאות"]);
  });

  it("never runs two steps of the same run at once", async () => {
    const [{ getDb }, schema, steps] = await Promise.all([import("@/lib/db"), import("@/lib/db/schema"), import("@/lib/research/steps")]);
    const db = await getDb();
    const [authority] = await db.insert(schema.authorities).values({ name: "רשות", websiteUrl: "https://example.muni.il", profile: emptyProfile() }).returning();
    const runId = await steps.startResearch({ authorityId: authority.id });
    await db.update(schema.researchRuns).set({ lockedUntil: new Date(Date.now() + 60_000) }).where(eq(schema.researchRuns.id, runId));
    const status = await steps.researchStep(runId, { client: scripted([]) });
    expect(status).toMatchObject({ status: "running", busy: true });
  });

  it("gives up after repeated failures with a readable error", async () => {
    const [{ getDb }, schema, steps] = await Promise.all([import("@/lib/db"), import("@/lib/db/schema"), import("@/lib/research/steps")]);
    const db = await getDb();
    const [authority] = await db.insert(schema.authorities).values({ name: "רשות", websiteUrl: "https://example2.muni.il", profile: emptyProfile() }).returning();
    const runId = await steps.startResearch({ authorityId: authority.id });
    const failing: ResearchClient = {
      beta: { messages: { stream() { throw new Error("network down"); } } },
    };
    expect((await steps.researchStep(runId, { client: failing })).status).toBe("running");
    expect((await steps.researchStep(runId, { client: failing })).status).toBe("running");
    const last = await steps.researchStep(runId, { client: failing });
    expect(last.status).toBe("error");
    expect(last.error).toContain("network down");
  });

  it("builds the domain list from the website and the extra domains", async () => {
    const steps = await import("@/lib/research/steps");
    expect(steps.researchDomains("https://www.tel-aviv.gov.il/Residents", "vaada.tel-aviv.gov.il, https://www.complot.co.il/x")).toEqual([
      "tel-aviv.gov.il",
      "vaada.tel-aviv.gov.il",
      "complot.co.il",
    ]);
  });
});
