import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import MailComposer from "nodemailer/lib/mail-composer";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PDF_BYTES, startGraphMock, startSmtpMock, UNDELIVERABLE, type GraphMock, type SmtpMock } from "./helpers/mocks";

let graph: GraphMock;
let smtp: SmtpMock;
let filesDir: string;

beforeAll(async () => {
  graph = await startGraphMock();
  smtp = await startSmtpMock();
  filesDir = mkdtempSync(path.join(tmpdir(), "t4-files-"));
  Object.assign(process.env, {
    PGLITE_DIR: "memory",
    LOCAL_FILES_DIR: filesDir,
    APP_URL: "https://t4.example",
    WHATSAPP_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "12345",
    WHATSAPP_API_BASE: graph.base,
    WHATSAPP_APP_SECRET: "secret",
    WHATSAPP_VERIFY_TOKEN: "verify",
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String(smtp.port),
    SMTP_USER: "office@t4.example",
    SMTP_PASS: "app-password",
  });
});

afterAll(async () => {
  await graph.close();
  await smtp.close();
  rmSync(filesDir, { recursive: true, force: true });
});

async function modules() {
  const [db, schema, workflow, data, inbound, storage] = await Promise.all([
    import("@/lib/db"),
    import("@/lib/db/schema"),
    import("@/lib/workflow"),
    import("@/lib/data"),
    import("@/lib/inbound"),
    import("@/lib/storage"),
  ]);
  return { db: await db.getDb(), schema, workflow, data, inbound, storage };
}

async function newProject(name = "הרצל 12") {
  const { db, schema } = await modules();
  const [p] = await db.insert(schema.projects).values({ name, address: "הרצל 12, חיפה" }).returning();
  return p;
}

async function setMode(mode: "auto" | "manual") {
  const { db, schema, data } = await modules();
  await data.getSettings();
  await db.update(schema.settings).set({ sendMode: mode }).where(eq(schema.settings.id, 1));
}

async function consultant(id: string) {
  const { db, schema } = await modules();
  const [c] = await db.select().from(schema.consultants).where(eq(schema.consultants.id, id));
  return c;
}

async function completeChecklist(consultantId: string) {
  const { db, schema } = await modules();
  await db.update(schema.checklistItems).set({ done: true }).where(eq(schema.checklistItems.consultantId, consultantId));
}

beforeEach(async () => {
  graph.sent.length = 0;
  smtp.mails.length = 0;
  await setMode("auto");
});

describe("sending a signature request", () => {
  it("refuses to send before the checklist is complete", async () => {
    const { workflow } = await modules();
    const project = await newProject();
    const id = await workflow.createConsultant(project.id, {
      role: "יועץ חשמל",
      phone: "052-1234567",
      email: "dana@example.com",
      checklist: ["המתקן נבדק", "הוכנה תוכנית עדות"],
    });
    await expect(workflow.sendSignatureRequest(id)).rejects.toThrow(/צ'קליסט/);
    expect(graph.sent).toHaveLength(0);
  });

  it("sends by WhatsApp template and by email with the form attached, then a reminder", async () => {
    const { workflow, storage, db, schema } = await modules();
    const project = await newProject();
    const id = await workflow.createConsultant(project.id, {
      role: "יועץ חשמל",
      name: "דנה כהן",
      phone: "052-1234567",
      email: "dana@example.com",
      formTitle: "הצהרת מתכנן החשמל",
      checklist: ["המתקן נבדק"],
    });
    await completeChecklist(id);
    const key = storage.makeKey(`forms-uploaded/${id}`, "הצהרה.pdf");
    await storage.putFile(key, PDF_BYTES, "application/pdf");
    await db.update(schema.consultants).set({ formFileKey: key, formFileName: "הצהרה.pdf" }).where(eq(schema.consultants.id, id));

    const results = await workflow.sendSignatureRequest(id);
    expect(results.map((r) => [r.channel, r.status])).toEqual([
      ["whatsapp", "sent"],
      ["email", "sent"],
    ]);

    const wa = graph.sent[0] as { to: string; type: string; template: { name: string; language: { code: string }; components: { type: string; parameters: { text: string }[] }[] } };
    expect(wa.to).toBe("972521234567");
    expect(wa.type).toBe("template");
    expect(wa.template.name).toBe("t4_signature_request");
    expect(wa.template.language.code).toBe("he");
    const params = wa.template.components[0].parameters.map((p) => p.text);
    const c = await consultant(id);
    expect(params).toEqual(["דנה כהן", "הצהרת מתכנן החשמל", "הרצל 12 (הרצל 12, חיפה)", `https://t4.example/u/${c.token}`]);

    expect(smtp.mails).toHaveLength(1);
    const mail = smtp.mails[0];
    expect(mail.subject).toContain(`[T4-${c.token.slice(0, 8)}]`);
    expect(mail.to && "text" in mail.to ? mail.to.text : "").toContain("dana@example.com");
    expect(mail.attachments.map((a) => a.filename)).toEqual(["הצהרה.pdf"]);
    expect(mail.html).toContain(`https://t4.example/u/${c.token}`);

    expect(c.status).toBe("sent");
    expect(c.sendCount).toBe(1);
    expect(c.firstSentAt).toBeInstanceOf(Date);

    await workflow.sendSignatureRequest(id);
    const reminder = graph.sent[1] as { template: { name: string } };
    expect(reminder.template.name).toBe("t4_signature_reminder");
    expect(smtp.mails[1].subject).toMatch(/^תזכורת: /);
    expect((await consultant(id)).sendCount).toBe(2);
  });

  it("falls back to a manual link when WhatsApp refuses the number", async () => {
    const { workflow } = await modules();
    const project = await newProject();
    const id = await workflow.createConsultant(project.id, { role: "מודד", phone: "050-0000000", checklist: [] });
    const results = await workflow.sendSignatureRequest(id);
    expect(results[0].status).toBe("failed");
    expect(results[0].message).toContain("ייתכן שלמספר אין וואטסאפ");
    expect(results[0].link).toMatch(/^https:\/\/wa\.me\/972500000000\?text=/);
    expect((await consultant(id)).status).toBe("pending");
    expect(UNDELIVERABLE).toBe("972500000000");
  });

  it("in semi-automatic mode only prepares the messages", async () => {
    const { workflow } = await modules();
    await setMode("manual");
    const project = await newProject();
    const id = await workflow.createConsultant(project.id, { role: "יועץ נגישות", phone: "0541112222", email: "a@b.co" });
    const results = await workflow.sendSignatureRequest(id);
    expect(results.map((r) => r.status)).toEqual(["manual", "manual"]);
    expect(results[0].link).toMatch(/^https:\/\/wa\.me\/972541112222/);
    expect(results[1].link).toMatch(/^mailto:a@b\.co\?subject=/);
    expect(graph.sent).toHaveLength(0);
    expect((await consultant(id)).status).toBe("pending");

    await workflow.markManualSend(id, "whatsapp", false);
    expect((await consultant(id)).status).toBe("sent");
  });
});

describe("receiving signed forms", () => {
  function webhook(from: string, id: string, media = true) {
    return {
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [{ wa_id: from, profile: { name: "יועץ" } }],
                messages: [
                  media
                    ? { from, id, type: "document", document: { id: "media-1", mime_type: "application/pdf", filename: "חתום.pdf" } }
                    : { from, id, type: "text", text: { body: "אשלח מחר" } },
                ],
              },
            },
          ],
        },
      ],
    };
  }

  it("attaches a WhatsApp document to the consultant, once, and confirms receipt", async () => {
    const { workflow, inbound, db, schema } = await modules();
    const project = await newProject();
    const id = await workflow.createConsultant(project.id, { role: "יועץ בטיחות", phone: "0529998888" });
    await workflow.sendSignatureRequest(id);
    graph.sent.length = 0;

    await inbound.handleWhatsAppWebhook(webhook("972529998888", "wamid.in.1"));
    await inbound.handleWhatsAppWebhook(webhook("972529998888", "wamid.in.1")); // Meta retries

    const files = await db.select().from(schema.receivedFiles).where(eq(schema.receivedFiles.consultantId, id));
    expect(files).toHaveLength(1);
    expect(files[0]).toMatchObject({ fileName: "חתום.pdf", source: "whatsapp", match: "sender", status: "new", contentType: "application/pdf" });
    expect((await consultant(id)).status).toBe("received");
    expect(graph.sent).toHaveLength(1);
    expect((graph.sent[0] as { type: string }).type).toBe("text");

    await workflow.approveFile(files[0].id);
    const approved = await consultant(id);
    expect(approved.status).toBe("approved");
    expect(approved.approvedAt).toBeInstanceOf(Date);
  });

  it("marks a file as ambiguous when one number has several open requests", async () => {
    const { workflow, inbound, db, schema } = await modules();
    const p1 = await newProject("פרויקט א");
    const p2 = await newProject("פרויקט ב");
    const a = await workflow.createConsultant(p1.id, { role: "קונסטרוקטור", phone: "0527770000" });
    const b = await workflow.createConsultant(p2.id, { role: "קונסטרוקטור", phone: "052-777-0000" });
    await workflow.sendSignatureRequest(a);
    await new Promise((r) => setTimeout(r, 10));
    await workflow.sendSignatureRequest(b);
    await inbound.handleWhatsAppWebhook(webhook("972527770000", "wamid.in.2"));
    const [file] = await db.select().from(schema.receivedFiles).where(eq(schema.receivedFiles.consultantId, b));
    expect(file.match).toBe("ambiguous");

    await workflow.assignFile(file.id, a);
    expect((await consultant(a)).status).toBe("received");
    expect((await consultant(b)).status).toBe("sent");
  });

  it("keeps files from unknown numbers for manual assignment and logs texts", async () => {
    const { inbound, data, workflow, db, schema } = await modules();
    await inbound.handleWhatsAppWebhook(webhook("972531234000", "wamid.in.3"));
    const unassigned = await data.listUnassignedFiles();
    expect(unassigned.some((f) => f.sender.startsWith("972531234000"))).toBe(true);

    const project = await newProject();
    const id = await workflow.createConsultant(project.id, { role: "אדריכל", phone: "0531234111" });
    await inbound.handleWhatsAppWebhook(webhook("972531234111", "wamid.in.4", false));
    const events = await db.select().from(schema.events).where(eq(schema.events.consultantId, id));
    expect(events.some((e) => e.type === "inbound_text" && e.message.includes("אשלח מחר"))).toBe(true);
  });

  it("records a failed WhatsApp delivery on the consultant", async () => {
    const { workflow, inbound, db, schema } = await modules();
    const project = await newProject();
    const id = await workflow.createConsultant(project.id, { role: "יועץ מעליות", phone: "0521112233" });
    await workflow.sendSignatureRequest(id);
    const [sentEvent] = await db.select().from(schema.events).where(eq(schema.events.consultantId, id));
    await inbound.handleWhatsAppWebhook({
      entry: [{ changes: [{ value: { statuses: [{ id: sentEvent.externalId, status: "failed", errors: [{ code: 131026, title: "x" }] }] } }] }],
    });
    const events = await db.select().from(schema.events).where(eq(schema.events.consultantId, id));
    expect(events.some((e) => e.type === "delivery_failed" && !e.ok)).toBe(true);
  });

  it("rejecting a file returns the consultant to waiting", async () => {
    const { workflow, storage, data } = await modules();
    const project = await newProject();
    const id = await workflow.createConsultant(project.id, { role: "יועץ גז", email: "gas@example.com" });
    await workflow.sendSignatureRequest(id);
    const key = storage.makeKey(`received/${id}`, "x.pdf");
    await storage.putFile(key, PDF_BYTES, "application/pdf");
    const file = await workflow.registerReceivedFile({
      consultantId: id,
      key,
      fileName: "x.pdf",
      contentType: "application/pdf",
      size: PDF_BYTES.length,
      source: "upload",
      match: "token",
    });
    expect((await consultant(id)).status).toBe("received");
    await workflow.rejectFile(file.id, "חסרה חתימה");
    expect((await consultant(id)).status).toBe("sent");
    expect(await data.getReceivedFile(file.id)).toMatchObject({ status: "rejected", note: "חסרה חתימה" });
  });

  it("matches an emailed reply by the reference in the subject", async () => {
    const { workflow, inbound, db, schema } = await modules();
    const project = await newProject();
    const id = await workflow.createConsultant(project.id, { role: "יועץ אינסטלציה", email: "plumb@example.com" });
    const c = await consultant(id);
    const source = await new MailComposer({
      from: "someone.else@example.com",
      to: "office@t4.example",
      subject: `Re: בקשה לחתימה [T4-${c.token.slice(0, 8)}]`,
      text: "מצורף",
      attachments: [{ filename: "טופס חתום.pdf", content: PDF_BYTES, contentType: "application/pdf" }],
    })
      .compile()
      .build();
    const stored = await inbound.processEmailSource(source, {
      from: "someone.else@example.com",
      subject: `Re: בקשה לחתימה [T4-${c.token.slice(0, 8)}]`,
      ref: c.token.slice(0, 8),
    });
    expect(stored).toBe(1);
    const [file] = await db.select().from(schema.receivedFiles).where(eq(schema.receivedFiles.consultantId, id));
    expect(file).toMatchObject({ fileName: "טופס חתום.pdf", source: "email", match: "token" });
  });

  it("matches an emailed reply by the sender when there is no reference", async () => {
    const { workflow, inbound, db, schema } = await modules();
    const project = await newProject();
    const id = await workflow.createConsultant(project.id, { role: "יועץ תנועה", email: "Traffic@Example.com" });
    const source = await new MailComposer({
      from: "traffic@example.com",
      subject: "טופס",
      text: "מצורף",
      attachments: [
        { filename: "scan.jpg", content: Buffer.from([0xff, 0xd8, 0xff, 0xe0]), contentType: "image/jpeg" },
        { filename: "evil.html", content: "<script>alert(1)</script>", contentType: "text/html" },
      ],
    })
      .compile()
      .build();
    const stored = await inbound.processEmailSource(source, { from: "traffic@example.com", subject: "טופס", ref: null });
    expect(stored).toBe(1);
    const files = await db.select().from(schema.receivedFiles).where(eq(schema.receivedFiles.consultantId, id));
    expect(files.map((f) => f.fileName)).toEqual(["scan.jpg"]);
  });
});
