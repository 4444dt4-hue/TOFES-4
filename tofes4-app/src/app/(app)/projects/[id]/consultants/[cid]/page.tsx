import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { approveWithoutFile, deleteConsultant, removeFormFile, reopen } from "@/app/actions/consultants";
import { ChecklistEditor } from "@/components/checklist-editor";
import { ConfirmButton } from "@/components/confirm-button";
import { ConsultantForm } from "@/components/consultant-form";
import { CopyButton } from "@/components/copy-button";
import { EventList } from "@/components/event-list";
import { ReceivedFilesList, type FileView } from "@/components/received-files";
import { RefreshingUploader } from "@/components/refreshing-uploader";
import { SendPanel } from "@/components/send-panel";
import { StatusBadge } from "@/components/status-badge";
import { buttonClass, Card, CardTitle, PageHeader } from "@/components/ui";
import { getConsultantDetail, getSettings } from "@/lib/data";
import { daysAgoLabel, formatBytes, formatDateTime } from "@/lib/format";
import { formLabel } from "@/lib/messages";
import { formatPhone, isWhatsAppCapable } from "@/lib/phone";
import { daysSince, displayStatus } from "@/lib/progress";
import { manualLinks, uploadLink } from "@/lib/workflow";

export const metadata: Metadata = { title: "יועץ" };

export default async function ConsultantPage({ params }: PageProps<"/projects/[id]/consultants/[cid]">) {
  const { id, cid } = await params;
  const detail = await getConsultantDetail(cid);
  if (!detail || detail.project.id !== id) notFound();
  const { consultant: c, project, items, files, history } = detail;
  const settings = await getSettings();

  const checklistTotal = items.length;
  const checklistDone = items.filter((i) => i.done).length;
  const status = displayStatus({ ...c, checklistTotal, checklistDone }, settings.reminderAfterDays);
  const reminder = c.sendCount > 0;
  const links = await manualLinks(c.id, reminder);
  const who = c.name || c.role;
  const link = uploadLink(c.token);

  const fileViews: FileView[] = files.map((f) => ({
    id: f.id,
    fileName: f.fileName,
    size: formatBytes(f.size),
    receivedAt: formatDateTime(f.receivedAt),
    source: f.source,
    sender: f.sender,
    note: f.note,
    match: f.match,
    status: f.status,
  }));

  return (
    <>
      <PageHeader
        back={{ href: `/projects/${project.id}`, label: project.name }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {c.role}
            <StatusBadge status={status} />
          </span>
        }
        subtitle={[c.name, c.company].filter(Boolean).join(" · ") || "לא הוזנו שם ופרטי קשר"}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardTitle>צ&apos;קליסט לפני חתימה</CardTitle>
            <p className="-mt-2 mb-4 text-sm text-muted">
              אפשר לשלוח את הטופס לחתימה רק אחרי שכל הסעיפים סומנו כבוצעו.
            </p>
            <ChecklistEditor consultantId={c.id} items={items.map((i) => ({ id: i.id, text: i.text, done: i.done }))} />
          </Card>

          <Card>
            <CardTitle>טפסים חתומים שהתקבלו</CardTitle>
            {fileViews.length ? (
              <ReceivedFilesList files={fileViews} />
            ) : (
              <p className="mb-4 text-sm text-muted">עדיין לא התקבל קובץ מהיועץ.</p>
            )}
            <div className="mt-4 border-t border-line pt-4">
              <p className="mb-2 text-sm font-medium">קיבלתם את הטופס החתום בדרך אחרת?</p>
              <RefreshingUploader consultantId={c.id} purpose="signed" buttonLabel="העלאת טופס חתום" />
            </div>
          </Card>

          <Card>
            <CardTitle>היסטוריה</CardTitle>
            <EventList events={history} />
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardTitle>שליחה לחתימה</CardTitle>
            <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
              <dt className="text-muted">טלפון</dt>
              <dd>
                <span className="ltr">{c.phone ? formatPhone(c.phone) : "—"}</span>
                {c.phone && !isWhatsAppCapable(c.phone) ? <span className="text-xs text-warning"> (לא נייד)</span> : null}
              </dd>
              <dt className="text-muted">מייל</dt>
              <dd className="break-all">
                <span className="ltr">{c.email || "—"}</span>
              </dd>
              <dt className="text-muted">נשלח</dt>
              <dd>
                {c.lastSentAt
                  ? `${daysAgoLabel(daysSince(c.lastSentAt))}${c.sendCount > 1 ? ` (${c.sendCount} פעמים)` : ""}`
                  : "עדיין לא"}
              </dd>
            </dl>
            {c.status === "approved" ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-success">הטופס אושר{c.approvedAt ? ` ב-${formatDateTime(c.approvedAt)}` : ""}.</p>
                <ConfirmButton action={reopen.bind(null, c.id)} title="לבטל את האישור?" description="הטופס יחזור לסטטוס ממתין.">
                  ביטול האישור
                </ConfirmButton>
              </div>
            ) : (
              <SendPanel
                consultantId={c.id}
                who={who}
                sendMode={settings.sendMode}
                checklistDone={checklistDone}
                checklistTotal={checklistTotal}
                hasPhone={Boolean(c.phone.trim())}
                hasEmail={Boolean(c.email.trim())}
                approved={false}
                reminder={reminder}
                manual={{ whatsapp: links.whatsapp, email: links.email }}
              />
            )}

            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-1 text-sm font-medium">קישור ההעלאה של היועץ</p>
              <p className="ltr mb-2 truncate text-xs text-muted" title={link}>
                {link}
              </p>
              <div className="flex flex-wrap gap-2">
                <CopyButton text={link} label="העתקת קישור" />
                <CopyButton text={links.text} label="העתקת ההודעה" />
              </div>
            </div>

            {c.status !== "approved" ? (
              <div className="mt-4 border-t border-line pt-4">
                <ConfirmButton
                  action={approveWithoutFile.bind(null, c.id)}
                  title="לסמן את הטופס כאושר?"
                  description="לשימוש כשהטופס החתום נמסר מחוץ למערכת (למשל על נייר)."
                  variant="ghost"
                >
                  סימון כאושר בלי קובץ
                </ConfirmButton>
              </div>
            ) : null}
          </Card>

          <Card>
            <CardTitle>הטופס לחתימה</CardTitle>
            <p className="mb-3 text-sm font-medium">{formLabel(c.formTitle, c.role)}</p>
            {c.formFileKey ? (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <a href={`/api/consultants/${c.id}/form`} target="_blank" rel="noopener" className={buttonClass("outline", "sm")}>
                  {c.formFileName ?? "צפייה בטופס"}
                </a>
                <ConfirmButton action={removeFormFile.bind(null, c.id)} title="להסיר את קובץ הטופס?" variant="ghost">
                  הסרה
                </ConfirmButton>
              </div>
            ) : c.formUrl ? (
              <p className="mb-3 text-sm">
                <a href={c.formUrl} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline">
                  קישור לטופס באתר הרשות
                </a>
                <span className="block text-xs text-muted">הטופס יצורף אוטומטית בזמן השליחה.</span>
              </p>
            ) : (
              <p className="mb-3 text-sm text-muted">לא צורף טופס. אפשר להעלות קובץ או להוסיף קישור בפרטי היועץ.</p>
            )}
            <RefreshingUploader consultantId={c.id} purpose="form" buttonLabel={c.formFileKey ? "החלפת הטופס" : "העלאת טופס"} />
          </Card>

          <Card>
            <CardTitle>פרטי היועץ</CardTitle>
            <ConsultantForm
              consultantId={c.id}
              full
              values={{
                role: c.role,
                name: c.name,
                company: c.company,
                email: c.email,
                phone: c.phone,
                formTitle: c.formTitle,
                formUrl: c.formUrl,
                notes: c.notes,
              }}
            />
            <div className="mt-4 border-t border-line pt-4">
              <ConfirmButton
                action={deleteConsultant.bind(null, c.id, true)}
                title={`למחוק את ${who}?`}
                description="היועץ, הצ'קליסט וההיסטוריה שלו יימחקו."
                danger
                variant="ghost"
              >
                מחיקת היועץ
              </ConfirmButton>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
