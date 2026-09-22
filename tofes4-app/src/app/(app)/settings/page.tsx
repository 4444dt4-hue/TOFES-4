import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CopyButton } from "@/components/copy-button";
import { SettingsForm, TestEmailButton } from "@/components/settings-form";
import { SyncInboxButton } from "@/components/sync-inbox-button";
import { Badge, Card, CardTitle, PageHeader } from "@/components/ui";
import {
  anthropicConfig,
  appUrl,
  cronSecret,
  imapConfig,
  isClaudeConfigured,
  isImapConfigured,
  isSmtpConfigured,
  isSupabaseStorage,
  isWhatsAppConfigured,
  isWhatsAppWebhookConfigured,
  smtpConfig,
  whatsappConfig,
} from "@/lib/config";
import { getSettings } from "@/lib/data";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "הגדרות" };

function Row({ title, ok, children }: { title: string; ok: boolean; children?: ReactNode }) {
  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{title}</span>
        <Badge tone={ok ? "success" : "neutral"}>{ok ? "מחובר" : "לא הוגדר"}</Badge>
      </div>
      {children ? <div className="flex flex-col gap-2 text-sm text-muted">{children}</div> : null}
    </li>
  );
}

function Env({ children }: { children: ReactNode }) {
  return <code className="ltr rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-ink">{children}</code>;
}

export default async function SettingsPage() {
  const settings = await getSettings();
  const wa = whatsappConfig();
  const webhookUrl = `${appUrl()}/api/webhooks/whatsapp`;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="הגדרות" />
      <Card className="mb-6">
        <CardTitle>שליחה והתראות</CardTitle>
        <SettingsForm
          values={{
            sendMode: settings.sendMode,
            reminderAfterDays: settings.reminderAfterDays,
            senderName: settings.senderName,
            ownerEmail: settings.ownerEmail,
            dailyDigest: settings.dailyDigest,
          }}
        />
      </Card>

      <Card>
        <CardTitle>חיבורים</CardTitle>
        <p className="-mt-2 mb-4 text-sm text-muted">
          החיבורים מוגדרים במשתני הסביבה של השרת (למשל ב-Vercel). ההסבר המלא נמצא בקובץ README של האפליקציה.
        </p>
        <ul className="flex flex-col divide-y divide-line">
          <Row title="וואטסאפ (WhatsApp Cloud API)" ok={isWhatsAppConfigured()}>
            {isWhatsAppConfigured() ? (
              <>
                <span>
                  תבניות: <Env>{wa.templateRequest}</Env>, <Env>{wa.templateReminder}</Env> (שפה <Env>{wa.templateLang}</Env>)
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  כתובת ה-Webhook לקבלת קבצים: <Env>{webhookUrl}</Env> <CopyButton text={webhookUrl} label="העתקה" />
                </span>
                {!isWhatsAppWebhookConfigured() ? (
                  <span className="text-warning">
                    כדי לקבל קבצים בוואטסאפ צריך להגדיר גם <Env>WHATSAPP_APP_SECRET</Env> ו-<Env>WHATSAPP_VERIFY_TOKEN</Env>.
                  </span>
                ) : null}
              </>
            ) : (
              <span>
                בינתיים ההודעות בוואטסאפ נשלחות ידנית מהטלפון שלכם. לשליחה אוטומטית צריך להגדיר <Env>WHATSAPP_TOKEN</Env> ו-
                <Env>WHATSAPP_PHONE_NUMBER_ID</Env>.
              </span>
            )}
          </Row>
          <Row title="שליחת מיילים (SMTP)" ok={isSmtpConfigured()}>
            {isSmtpConfigured() ? (
              <span className="flex flex-wrap items-center gap-2">
                נשלח מ-<Env>{smtpConfig().from}</Env> <TestEmailButton />
              </span>
            ) : (
              <span>
                צריך להגדיר <Env>SMTP_USER</Env> ו-<Env>SMTP_PASS</Env> (למשל ג׳ימייל עם סיסמת אפליקציה).
              </span>
            )}
          </Row>
          <Row title="קבלת טפסים במייל (IMAP)" ok={isImapConfigured()}>
            {isImapConfigured() ? (
              <>
                <span>
                  תיבה: <Env>{imapConfig().user}</Env>
                  {settings.lastInboxSyncAt ? ` · נבדק ${formatDateTime(settings.lastInboxSyncAt)}` : ""}
                </span>
                <SyncInboxButton />
              </>
            ) : (
              <span>משתמש באותם פרטים של שליחת המיילים (או <Env>IMAP_USER</Env> ו-<Env>IMAP_PASS</Env>).</span>
            )}
          </Row>
          <Row title="סריקת אתרי רשויות (Claude)" ok={isClaudeConfigured()}>
            {isClaudeConfigured() ? (
              <span>
                מודל: <Env>{anthropicConfig().model}</Env>
              </span>
            ) : (
              <span>
                צריך להגדיר <Env>ANTHROPIC_API_KEY</Env>.
              </span>
            )}
          </Row>
          <Row title="אחסון קבצים (Supabase Storage)" ok={isSupabaseStorage()}>
            {!isSupabaseStorage() ? <span>הקבצים נשמרים בתיקייה מקומית - מתאים רק להרצה על המחשב.</span> : null}
          </Row>
          <Row title="מסד נתונים (Postgres)" ok={Boolean(process.env.DATABASE_URL)}>
            {!process.env.DATABASE_URL ? <span>משתמש במסד נתונים מקומי - מתאים רק להרצה על המחשב.</span> : null}
          </Row>
          <Row title="משימות מתוזמנות (סיכום יומי ובדיקת מייל)" ok={Boolean(cronSecret())}>
            {!cronSecret() ? (
              <span>
                צריך להגדיר <Env>CRON_SECRET</Env>.
              </span>
            ) : null}
          </Row>
        </ul>
      </Card>
    </div>
  );
}
