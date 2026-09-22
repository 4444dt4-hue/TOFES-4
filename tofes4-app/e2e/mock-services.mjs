// Stand-ins for the external services, used by the end-to-end tests:
// the WhatsApp Cloud API (Graph API), an SMTP server and the Claude Messages API.
// Each records what it received; tests read the records from GET /__log.
import http from "node:http";
import { simpleParser } from "mailparser";
import { SMTPServer } from "smtp-server";

export const PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8");
}

export function startGraphMock(port, token) {
  const log = [];
  let n = 0;
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/__log") return json(res, 200, log);
    if (req.headers.authorization !== `Bearer ${token}`) return json(res, 401, { error: { message: "bad token", code: 190 } });
    if (req.method === "POST" && url.pathname.endsWith("/messages")) {
      const body = JSON.parse(await readBody(req));
      log.push(body);
      return json(res, 200, { messaging_product: "whatsapp", messages: [{ id: `wamid.e2e.${++n}` }] });
    }
    const media = url.pathname.match(/^\/v[\d.]+\/(media-[\w-]+)$/);
    if (req.method === "GET" && media) {
      return json(res, 200, { url: `http://127.0.0.1:${port}/bytes/${media[1]}`, mime_type: "application/pdf" });
    }
    if (req.method === "GET" && url.pathname.startsWith("/bytes/")) {
      res.writeHead(200, { "content-type": "application/pdf" });
      return res.end(PDF_BYTES);
    }
    json(res, 404, { error: { message: "not found" } });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

export function startSmtpMock(smtpPort, logPort) {
  const log = [];
  const smtp = new SMTPServer({
    secure: false,
    authOptional: true,
    allowInsecureAuth: true,
    disabledCommands: ["STARTTLS"],
    logger: false,
    onAuth(_auth, _session, cb) {
      cb(null, { user: "test" });
    },
    onData(stream, _session, cb) {
      simpleParser(stream)
        .then((mail) => {
          log.push({
            to: mail.to?.text ?? "",
            subject: mail.subject ?? "",
            text: mail.text ?? "",
            attachments: mail.attachments.map((a) => a.filename),
          });
          cb();
        })
        .catch(cb);
    },
  });
  const web = http.createServer((req, res) => json(res, 200, log));
  return Promise.all([
    new Promise((r) => smtp.listen(smtpPort, "127.0.0.1", r)),
    new Promise((r) => web.listen(logPort, "127.0.0.1", r)),
  ]);
}

// ---------------------------------------------------------------------------
// Claude Messages API (streaming)
// ---------------------------------------------------------------------------

export const RESEARCH_RESULT = {
  authorityName: "עיריית חיפה",
  summary: "הבקשה לאישור אכלוס מוגשת דרך מינהל ההנדסה, לאחר קבלת אישורי כל היועצים.",
  department: {
    name: "מינהל הנדסה - רישוי ופיקוח",
    address: "חסן שוקרי 14, חיפה",
    receptionHours: "ימים א׳, ג׳: 8:30-12:30",
    phone: "04-8356000",
    email: "rishui@haifa.muni.il",
    website: "https://www.haifa.muni.il/handasa",
    notes: "",
  },
  offices: [
    { name: "מחלקת פיקוח על הבנייה", address: "חסן שוקרי 14, קומה 3", receptionHours: "ימים ב׳, ד׳: 9:00-12:00", phone: "04-8356111", email: "", notes: "", sourceUrl: "https://www.haifa.muni.il/pikuach" },
  ],
  contacts: [
    { name: "משה לוי", role: "מפקח בנייה", department: "פיקוח על הבנייה", phone: "", mobile: "052-5550000", email: "moshe@haifa.muni.il", receptionHours: "", area: "הדר", isForm4Contact: false, isBuildingInspector: true, notes: "", sourceUrl: "https://www.haifa.muni.il/pikuach" },
    { name: "רונית כהן", role: "רכזת אישורי אכלוס", department: "רישוי", phone: "04-8356222", mobile: "", email: "ronit@haifa.muni.il", receptionHours: "", area: "", isForm4Contact: true, isBuildingInspector: false, notes: "", sourceUrl: "https://www.haifa.muni.il/handasa" },
  ],
  generalRequirements: [{ text: "תשלום היטלי פיתוח", sourceUrl: "https://www.haifa.muni.il/handasa" }],
  consultants: [
    { role: "יועץ בטיחות אש", formTitle: "אישור יועץ הבטיחות לאכלוס", formUrl: "", checklist: ["מערכות הגילוי והכיבוי נבדקו", "התקבל אישור רשות הכבאות"], basis: "website", notes: "", sourceUrl: "https://www.haifa.muni.il/handasa" },
    { role: "מודד מוסמך", formTitle: "מפת מדידה לאכלוס", formUrl: "", checklist: ["בוצעה מדידת מצב קיים"], basis: "general", notes: "", sourceUrl: "" },
  ],
  forms: [{ title: "רשימת דרישות לאישור אכלוס", url: "https://www.haifa.muni.il/forms/tofes4.pdf", description: "", consultantRole: "" }],
  sources: ["https://www.haifa.muni.il/handasa", "https://www.haifa.muni.il/pikuach"],
  warnings: ["לא נמצאו שעות קבלה של מחלקת הפיקוח בימי חמישי"],
};

function sse(res, events) {
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  for (const e of events) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
  res.end();
}

function message(content, stopReason) {
  const events = [
    {
      type: "message_start",
      message: {
        id: `msg_${Date.now()}`,
        type: "message",
        role: "assistant",
        model: "claude-opus-5",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1200, output_tokens: 1 },
      },
    },
  ];
  content.forEach((block, index) => {
    if (block.type === "tool_use" || block.type === "server_tool_use") {
      events.push({ type: "content_block_start", index, content_block: { ...block, input: {} } });
      const text = JSON.stringify(block.input);
      for (let i = 0; i < text.length; i += 400) {
        events.push({ type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: text.slice(i, i + 400) } });
      }
    } else {
      events.push({ type: "content_block_start", index, content_block: block });
    }
    events.push({ type: "content_block_stop", index });
  });
  events.push({
    type: "message_delta",
    delta: { stop_reason: stopReason, stop_sequence: null },
    usage: { output_tokens: 300, server_tool_use: { web_search_requests: 0, web_fetch_requests: 1 } },
  });
  events.push({ type: "message_stop" });
  return events;
}

export function startClaudeMock(port) {
  const log = [];
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/__log") return json(res, 200, log);
    if (req.method !== "POST" || url.pathname !== "/v1/messages") return json(res, 404, { type: "error", error: { type: "not_found_error", message: "nope" } });
    const body = JSON.parse(await readBody(req));
    log.push({ headers: { "anthropic-beta": req.headers["anthropic-beta"] ?? "" }, body });
    if (!body.stream) return json(res, 400, { type: "error", error: { type: "invalid_request_error", message: "expected stream" } });
    // First turn: read a page and pause. Next turn: submit the result.
    if (body.messages.length === 1) {
      const fetchUse = { type: "server_tool_use", id: "srvtoolu_e2e1", name: "web_fetch", input: { url: "https://www.haifa.muni.il/handasa" } };
      const fetchResult = {
        type: "web_fetch_tool_result",
        tool_use_id: "srvtoolu_e2e1",
        content: {
          type: "web_fetch_result",
          url: "https://www.haifa.muni.il/handasa",
          content: { type: "document", source: { type: "text", media_type: "text/plain", data: "מינהל הנדסה" } },
        },
      };
      return sse(res, message([fetchUse, fetchResult], "pause_turn"));
    }
    return sse(res, message([{ type: "tool_use", id: "toolu_e2e1", name: "submit_research", input: RESEARCH_RESULT }], "tool_use"));
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}
