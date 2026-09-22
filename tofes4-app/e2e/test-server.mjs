// Starts the mock services and the built app (`next start`) for the end-to-end tests.
// Uses a fresh temporary database and file folder on every run.
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { startClaudeMock, startGraphMock, startSmtpMock } from "./mock-services.mjs";

export const PORTS = { app: 3100, graph: 3201, smtp: 3202, smtpLog: 3203, claude: 3204 };
const dir = mkdtempSync(path.join(tmpdir(), "t4-e2e-"));

await startGraphMock(PORTS.graph, "e2e-token");
await startSmtpMock(PORTS.smtp, PORTS.smtpLog);
await startClaudeMock(PORTS.claude);

const env = {
  ...process.env,
  NODE_ENV: "production",
  APP_PASSWORD: "e2e-password",
  APP_URL: `http://localhost:${PORTS.app}`,
  PGLITE_DIR: path.join(dir, "db"),
  LOCAL_FILES_DIR: path.join(dir, "files"),
  WHATSAPP_TOKEN: "e2e-token",
  WHATSAPP_PHONE_NUMBER_ID: "10001",
  WHATSAPP_API_BASE: `http://127.0.0.1:${PORTS.graph}`,
  WHATSAPP_APP_SECRET: "e2e-app-secret",
  WHATSAPP_VERIFY_TOKEN: "e2e-verify",
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: String(PORTS.smtp),
  SMTP_USER: "office@t4.test",
  SMTP_PASS: "e2e-smtp",
  ANTHROPIC_API_KEY: "e2e-key",
  ANTHROPIC_BASE_URL: `http://127.0.0.1:${PORTS.claude}`,
  CRON_SECRET: "e2e-cron",
  // No IMAP server in the tests: a closed local port makes the mailbox check fail fast.
  IMAP_HOST: "127.0.0.1",
  IMAP_PORT: "3299",
};
delete env.DATABASE_URL;
delete env.SUPABASE_URL;
delete env.SUPABASE_SERVICE_ROLE_KEY;

const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORTS.app)], {
  env,
  stdio: "inherit",
});
const stop = () => app.kill("SIGTERM");
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
app.on("exit", (code) => process.exit(code ?? 0));
