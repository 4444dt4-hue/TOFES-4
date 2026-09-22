import http from "node:http";
import type { AddressInfo } from "node:net";
import { simpleParser, type ParsedMail } from "mailparser";
import { SMTPServer } from "smtp-server";

/** Minimal stand-ins for the WhatsApp Cloud API and an SMTP server. */

export const PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

export interface GraphMock {
  base: string;
  sent: Record<string, unknown>[];
  close: () => Promise<void>;
}

/** Numbers that make the mock answer like WhatsApp does for an undeliverable recipient. */
export const UNDELIVERABLE = "972500000000";

export async function startGraphMock(token = "test-token"): Promise<GraphMock> {
  const sent: Record<string, unknown>[] = [];
  let counter = 0;
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const auth = req.headers.authorization;
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (auth !== `Bearer ${token}`) return json(401, { error: { message: "bad token", code: 190 } });

    if (req.method === "POST" && url.pathname.endsWith("/messages")) {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (body.to === UNDELIVERABLE) {
        return json(400, { error: { message: "Message undeliverable", code: 131026 } });
      }
      sent.push(body);
      return json(200, { messaging_product: "whatsapp", messages: [{ id: `wamid.out.${++counter}` }] });
    }
    const media = url.pathname.match(/^\/v[\d.]+\/(media-[\w-]+)$/);
    if (req.method === "GET" && media) {
      return json(200, { url: `http://localhost:${(server.address() as AddressInfo).port}/bytes/${media[1]}`, mime_type: "application/pdf" });
    }
    if (req.method === "GET" && url.pathname.startsWith("/bytes/")) {
      res.writeHead(200, { "content-type": "application/pdf" });
      return res.end(PDF_BYTES);
    }
    json(404, { error: { message: "not found" } });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as AddressInfo).port;
  return {
    base: `http://127.0.0.1:${port}`,
    sent,
    close: () => new Promise((r) => server.close(() => r())),
  };
}

export interface SmtpMock {
  port: number;
  mails: ParsedMail[];
  close: () => Promise<void>;
}

export async function startSmtpMock(): Promise<SmtpMock> {
  const mails: ParsedMail[] = [];
  const server = new SMTPServer({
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
          mails.push(mail);
          cb();
        })
        .catch(cb);
    },
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.server.address() as AddressInfo).port;
  return { port, mails, close: () => new Promise((r) => server.close(() => r())) };
}
