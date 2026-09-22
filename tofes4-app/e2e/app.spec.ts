import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

// Runs against e2e/test-server.mjs: the built app plus mock WhatsApp, SMTP and Claude services.
const MOCK = {
  graph: "http://127.0.0.1:3201/__log",
  smtp: "http://127.0.0.1:3203/",
  claude: "http://127.0.0.1:3204/__log",
};
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const SHOTS = "test-results/screens";

test.describe.configure({ mode: "serial" });

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("סיסמה").fill("e2e-password");
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("heading", { name: "לוח בקרה" })).toBeVisible();
}

async function mockLog<T>(url: string): Promise<T> {
  const res = await fetch(url);
  return (await res.json()) as T;
}

type WaMessage = {
  to: string;
  type: string;
  template?: { name: string; components: { parameters: { text: string }[] }[] };
  text?: { body: string };
};

let uploadLink = "";

test("login rejects a wrong password", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("סיסמה").fill("wrong");
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "הסיסמה שגויה" })).toBeVisible();
});

test("new project: Claude researches the authority, the user approves, consultants are created", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "פרויקט חדש" }).click();
  await page.getByLabel("שם הפרויקט *").fill("מגדלי הכרמל");
  await page.getByLabel("כתובת", { exact: true }).fill("הרצל 12, חיפה");
  await page.getByLabel("תאריך יעד לטופס 4").fill("2026-12-31");
  await page.getByLabel("כתובת האתר של הרשות").fill("https://www.haifa.muni.il");
  await expect(page.getByRole("radio", { name: "סריקת אתר הרשות עם Claude" })).toBeChecked();
  await page.getByRole("button", { name: "יצירת הפרויקט והתחלת הסריקה" }).click();

  await expect(page.getByRole("heading", { name: "סריקת אתר הרשות" })).toBeVisible();
  await expect(page.getByText("הסריקה הסתיימה. עברו על המידע")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("לא נמצאו שעות קבלה של מחלקת הפיקוח בימי חמישי")).toBeVisible();
  await expect(page.getByLabel("שם המחלקה")).toHaveValue("מינהל הנדסה - רישוי ופיקוח");
  await expect(page.getByPlaceholder("שם", { exact: true }).first()).toHaveValue("משה לוי");
  await page.screenshot({ path: `${SHOTS}/research-review.png`, fullPage: true });

  // The request to Claude: web tools limited to the authority's domain, refusal fallbacks on.
  const claude = await mockLog<{ headers: Record<string, string>; body: Record<string, unknown> }[]>(MOCK.claude);
  expect(claude).toHaveLength(2);
  const first = claude[0];
  expect(first.body.model).toBe("claude-opus-5");
  expect(first.body.fallbacks).toBe("default");
  expect(first.headers["anthropic-beta"]).toContain("server-side-fallback-2026-07-01");
  const tools = first.body.tools as { name: string; allowed_domains?: string[]; strict?: boolean }[];
  expect(tools.find((t) => t.name === "web_fetch")?.allowed_domains).toEqual(["haifa.muni.il"]);
  expect(tools.find((t) => t.name === "submit_research")?.strict).toBe(true);
  // The paused first turn was sent back as-is to resume it.
  expect((claude[1].body.messages as unknown[]).length).toBe(2);

  // Remove the second consultant before approving - edits are what gets saved.
  await expect(page.getByLabel("ליצור את רשימת היועצים בפרויקט מגדלי הכרמל")).toBeChecked();
  await page.getByRole("button", { name: "אישור ושמירה" }).click();

  await expect(page.getByRole("heading", { name: "מגדלי הכרמל" })).toBeVisible();
  await expect(page.getByRole("link", { name: "יועץ בטיחות אש" })).toBeVisible();
  await expect(page.getByRole("link", { name: "מודד מוסמך" })).toBeVisible();
  await expect(page.getByText("0/2").first()).toBeVisible();
});

test("the consultant's form can be sent only after the checklist is complete", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: /מגדלי הכרמל/ }).click();
  // In the project list the consultant waits for its checklist.
  const row = page.getByRole("listitem").filter({ hasText: "יועץ בטיחות אש" });
  await expect(row.getByText("צ'קליסט בתהליך")).toBeVisible();
  await expect(row.getByText("0/2")).toBeVisible();
  await row.getByRole("link", { name: "יועץ בטיחות אש" }).click();
  await expect(page.getByRole("heading", { name: /יועץ בטיחות אש/ })).toBeVisible();

  const send = page.getByRole("button", { name: "שליחה לחתימה" });
  await expect(send).toBeDisabled();
  await expect(page.getByText("יש להשלים את הצ'קליסט (0/2) לפני השליחה")).toBeVisible();

  await page.getByLabel("שם", { exact: true }).fill("דנה כהן");
  await page.getByLabel("טלפון נייד").fill("052-1234567");
  await page.getByLabel("מייל", { exact: true }).fill("dana@example.com");
  await page.getByRole("button", { name: "שמירה", exact: true }).click();
  await expect(page.getByText("הפרטים נשמרו")).toBeVisible();

  await page.getByText("מערכות הגילוי והכיבוי נבדקו").click();
  await expect(send).toBeDisabled();
  await page.getByText("התקבל אישור רשות הכבאות").click();
  await expect(send).toBeEnabled();

  await send.click();
  await expect(page.getByRole("heading", { name: "לשלוח בקשת חתימה לדנה כהן?" })).toBeVisible();
  await page.getByRole("button", { name: "כן, לשלוח" }).click();
  const results = page.locator('ul[aria-live="polite"]');
  await expect(results.getByText("נשלח בוואטסאפ")).toBeVisible();
  await expect(results.getByText("נשלח במייל", { exact: true })).toBeVisible();

  const wa = await mockLog<WaMessage[]>(MOCK.graph);
  const request = wa.find((m) => m.type === "template");
  expect(request?.to).toBe("972521234567");
  expect(request?.template?.name).toBe("t4_signature_request");
  const params = request?.template?.components[0].parameters.map((p) => p.text) ?? [];
  expect(params.slice(0, 3)).toEqual(["דנה כהן", "אישור יועץ הבטיחות לאכלוס", "מגדלי הכרמל (הרצל 12, חיפה)"]);
  uploadLink = params[3];
  expect(uploadLink).toMatch(/^http:\/\/localhost:3100\/u\/[\w-]{24}$/);

  const mails = await mockLog<{ to: string; subject: string; text: string }[]>(MOCK.smtp);
  expect(mails[0].to).toContain("dana@example.com");
  expect(mails[0].subject).toMatch(/^בקשה לחתימה – אישור יועץ הבטיחות לאכלוס – מגדלי הכרמל \[T4-[\w-]{8}\]$/);
  expect(mails[0].text).toContain(uploadLink);

  await page.reload();
  await expect(page.getByText("נשלח, ממתין לחתימה")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/consultant.png`, fullPage: true });
});

test("the consultant uploads the signed form from the link, and the owner approves it", async ({ browser, page }) => {
  expect(uploadLink).not.toBe("");
  const consultantContext = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "he-IL" });
  const phone = await consultantContext.newPage();
  await phone.goto(uploadLink);
  await expect(phone.getByRole("heading", { name: "שלום דנה כהן," })).toBeVisible();
  await expect(phone.getByText("אישור יועץ הבטיחות לאכלוס", { exact: true })).toBeVisible();
  await phone.screenshot({ path: `${SHOTS}/upload-mobile.png`, fullPage: true });
  await phone.locator('input[type="file"]').setInputFiles({ name: "טופס חתום.pdf", mimeType: "application/pdf", buffer: PDF });
  await expect(phone.getByText("תודה! הקובץ התקבל")).toBeVisible();
  await consultantContext.close();

  await login(page);
  await expect(page.getByRole("heading", { name: "טפסים שהתקבלו וממתינים לאישורך" })).toBeVisible();
  await page.getByRole("link", { name: "לבדיקה" }).first().click();
  await expect(page.getByRole("link", { name: "טופס חתום.pdf" }).first()).toBeVisible();

  const fileHref = await page.getByRole("link", { name: "טופס חתום.pdf" }).first().getAttribute("href");
  const file = await page.request.get(fileHref ?? "");
  expect(file.status()).toBe(200);
  expect(file.headers()["content-type"]).toBe("application/pdf");
  expect(Buffer.from(await file.body()).subarray(0, 5).toString()).toBe("%PDF-");

  await page.getByRole("button", { name: "אישור הטופס" }).click();
  await expect(page.getByText("אושר", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "מגדלי הכרמל" }).click();
  await expect(page.getByText("1/2").first()).toBeVisible();
  await expect(page.getByText("50%").first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/project.png`, fullPage: true });
});

test("semi-automatic mode prepares WhatsApp and email messages for the user to send", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "הגדרות" }).click();
  await page.getByText("חצי אוטומטי").click();
  await page.getByRole("button", { name: "שמירת ההגדרות" }).click();
  await expect(page.getByText("ההגדרות נשמרו")).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: /מגדלי הכרמל/ }).click();
  await page.getByRole("link", { name: "מודד מוסמך" }).click();
  await expect(page.getByRole("heading", { name: /מודד מוסמך/ })).toBeVisible();
  await page.getByLabel("טלפון נייד").fill("0541112222");
  await page.getByRole("button", { name: "שמירה", exact: true }).click();
  await expect(page.getByText("הפרטים נשמרו")).toBeVisible();
  await page.getByText("בוצעה מדידת מצב קיים").click();

  const wa = page.getByRole("link", { name: "שליחה בוואטסאפ" });
  await expect(wa).toBeVisible();
  const href = (await wa.getAttribute("href")) ?? "";
  expect(href).toMatch(/^https:\/\/wa\.me\/972541112222\?text=/);
  expect(decodeURIComponent(href.split("text=")[1])).toContain("מפת מדידה לאכלוס");

  await page.context().route("https://wa.me/**", (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "ok" }));
  const popup = page.waitForEvent("popup");
  await wa.click();
  await (await popup).close();
  await page.reload();
  await expect(page.getByText("נשלח, ממתין לחתימה")).toBeVisible();

  // back to automatic for the following tests
  await page.goto("/settings");
  await page.getByText("אוטומטי מלא").click();
  await page.getByRole("button", { name: "שמירת ההגדרות" }).click();
  await expect(page.getByText("ההגדרות נשמרו")).toBeVisible();
});

test("authority page lists inspectors with ready WhatsApp messages", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "רשויות" }).click();
  await page.getByRole("link", { name: /עיריית חיפה/ }).click();
  await expect(page.getByText("חסן שוקרי 14, חיפה")).toBeVisible();
  await expect(page.getByText("ימים א׳, ג׳: 8:30-12:30")).toBeVisible();
  const inspector = page.getByRole("listitem").filter({ hasText: "משה לוי" });
  await expect(inspector.getByText("מפקח/ת בנייה")).toBeVisible();
  await inspector.getByRole("button", { name: "וואטסאפ" }).click();
  const message = page.getByRole("textbox", { name: "נוסח ההודעה" });
  await expect(message).toHaveValue(/שלום משה לוי,/);
  await expect(message).toHaveValue(/מגדלי הכרמל/);
  // wa.me is not reachable from the test machine: answer it locally and record the address.
  const opened: string[] = [];
  await page.context().route("https://wa.me/**", (route) => {
    opened.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "text/plain", body: "ok" });
  });
  const popup = page.waitForEvent("popup");
  await page.getByRole("button", { name: "פתיחה בוואטסאפ" }).click();
  await (await popup).close();
  expect(opened[0]).toMatch(/^https:\/\/wa\.me\/972525550000\?text=/);
  expect(decodeURIComponent(opened[0].split("text=")[1])).toContain("מגדלי הכרמל");
  await page.screenshot({ path: `${SHOTS}/authority.png`, fullPage: true });
});

test("files sent by WhatsApp from an unknown number wait in the inbox for assignment", async ({ page, request }) => {
  const verify = await request.get("/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=e2e-verify&hub.challenge=12345");
  expect(await verify.text()).toBe("12345");
  expect((await request.get("/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1")).status()).toBe(403);

  const body = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              contacts: [{ wa_id: "972539990000", profile: { name: "מודד" } }],
              messages: [
                { from: "972539990000", id: "wamid.e2e.in.1", type: "document", document: { id: "media-e2e", mime_type: "application/pdf", filename: "מפה חתומה.pdf" } },
              ],
            },
          },
        ],
      },
    ],
  });
  const bad = await request.post("/api/webhooks/whatsapp", { data: body, headers: { "content-type": "application/json", "x-hub-signature-256": "sha256=00" } });
  expect(bad.status()).toBe(401);
  const signature = `sha256=${createHmac("sha256", "e2e-app-secret").update(body).digest("hex")}`;
  const ok = await request.post("/api/webhooks/whatsapp", { data: body, headers: { "content-type": "application/json", "x-hub-signature-256": signature } });
  expect(ok.status()).toBe(200);

  await login(page);
  await expect(async () => {
    await page.goto("/inbox");
    await expect(page.getByRole("link", { name: "מפה חתומה.pdf" })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  const row = page.getByRole("listitem").filter({ hasText: "מפה חתומה.pdf" });
  await row.getByLabel("שיוך ליועץ").selectOption({ label: "מודד מוסמך" });
  await row.getByRole("button", { name: "שיוך" }).click();
  await expect(page.getByRole("heading", { name: "ממתינים לאישורך" })).toBeVisible();
  await expect(page.getByText("מודד מוסמך").first()).toBeVisible();
});

test("protected endpoints refuse anonymous callers", async ({ request }) => {
  expect((await request.get("/api/cron/daily")).status()).toBe(401);
  const cron = await request.get("/api/cron/daily", { headers: { authorization: "Bearer e2e-cron" } });
  expect(cron.status()).toBe(200);
  const summary = (await cron.json()) as { inbox: { ok: boolean }; digest: { sent: boolean } };
  expect(summary.inbox.ok).toBe(false); // no mailbox in the test environment
  expect(summary.digest.sent).toBe(false); // no owner email configured yet
  expect((await request.get("/api/files/00000000-0000-0000-0000-000000000000")).status()).toBe(401);
  expect((await request.post("/api/research/00000000-0000-0000-0000-000000000000/step")).status()).toBe(401);
  expect((await request.get("/u/not-a-real-token-at-all")).status()).toBe(404);
  const upload = await request.post("/api/public/not-a-real-token-at-all/upload", { data: { fileName: "a.pdf", contentType: "application/pdf", size: 10 } });
  expect(upload.status()).toBe(404);
});

test("dashboard shows the project's progress", async ({ page }) => {
  await login(page);
  const card = page.getByRole("link", { name: /מגדלי הכרמל/ });
  await expect(card.getByText("50%")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/dashboard.png`, fullPage: true });
});
