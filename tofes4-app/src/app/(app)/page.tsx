import Link from "next/link";
import { after } from "next/server";
import { OverdueList, type OverdueItem } from "@/components/overdue-list";
import { StatTile } from "@/components/stat-tile";
import { Card, CardTitle, EmptyState, LinkButton, Notice, PageHeader, ProgressBar } from "@/components/ui";
import { isClaudeConfigured, isImapConfigured, isSmtpConfigured, isWhatsAppConfigured } from "@/lib/config";
import {
  getSettings,
  listConsultantsForProjects,
  listFilesAwaitingReview,
  listOverdue,
  listProjects,
  listUnassignedFiles,
} from "@/lib/data";
import { daysLabel, daysUntil, formatDate, formatDateTime } from "@/lib/format";
import { lastInboxAttempt, syncInbox } from "@/lib/inbound";
import { daysSince, projectPace, projectStats } from "@/lib/progress";
import { buildManualLinks } from "@/lib/workflow";

const INBOX_SYNC_EVERY_MS = 10 * 60 * 1000;

export default async function DashboardPage() {
  const settings = await getSettings();
  const now = new Date();

  // Check the mailbox in the background when the dashboard is opened (at most every 10 minutes).
  if (
    isImapConfigured() &&
    (!settings.lastInboxSyncAt || now.getTime() - settings.lastInboxSyncAt.getTime() > INBOX_SYNC_EVERY_MS) &&
    now.getTime() - lastInboxAttempt() > INBOX_SYNC_EVERY_MS
  ) {
    after(() => syncInbox().then(() => undefined));
  }

  const [projects, overdue, review, unassigned] = await Promise.all([
    listProjects(),
    listOverdue(settings.reminderAfterDays, now),
    listFilesAwaitingReview(),
    listUnassignedFiles(),
  ]);
  const consultants = await listConsultantsForProjects(projects.map((p) => p.id));
  const byProject = new Map<string, typeof consultants>();
  for (const c of consultants) byProject.set(c.projectId, [...(byProject.get(c.projectId) ?? []), c]);

  const totals = projectStats(consultants, settings.reminderAfterDays, now);
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const overdueItems: OverdueItem[] = overdue.map((c) => {
    const project = projectById.get(c.projectId);
    const links = project ? buildManualLinks(c, project, settings.senderName, true) : { whatsapp: null, email: null };
    return {
      id: c.id,
      projectId: c.projectId,
      projectName: c.projectName,
      who: c.name ? `${c.role} - ${c.name}` : c.role,
      role: c.role,
      daysAgo: daysSince(c.lastSentAt, now),
      sendCount: c.sendCount,
      channels: [c.phone ? "וואטסאפ" : null, c.email ? "מייל" : null].filter(Boolean).join(" ו"),
      manual: { whatsapp: links.whatsapp, email: links.email },
    };
  });

  const missing = [
    !isWhatsAppConfigured() ? "וואטסאפ אוטומטי" : null,
    !isSmtpConfigured() ? "שליחת מיילים" : null,
    !isClaudeConfigured() ? "סריקת אתרי רשויות (Claude)" : null,
  ].filter(Boolean);

  return (
    <>
      <PageHeader
        title="לוח בקרה"
        subtitle={settings.lastInboxSyncAt ? `המייל נבדק לאחרונה ${formatDateTime(settings.lastInboxSyncAt)}` : undefined}
        actions={<LinkButton href="/projects/new">פרויקט חדש</LinkButton>}
      />

      {missing.length ? (
        <Notice tone="info" className="mb-6">
          עוד לא חוברו: {missing.join(", ")}. המערכת עובדת גם בלעדיהם (שליחה ידנית מהוואטסאפ והמייל שלכם).{" "}
          <Link href="/settings" className="font-medium underline">
            להגדרות
          </Link>
        </Notice>
      ) : null}

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="פרויקטים פעילים" value={projects.length} />
        <StatTile label="טפסים שאושרו" value={`${totals.approved}/${totals.total}`} note={`${totals.percent}%`} tone="success" />
        <StatTile
          label="טרם התקבלו"
          value={overdue.length}
          note={`נשלחו לפני ${daysLabel(settings.reminderAfterDays)} או יותר`}
          tone={overdue.length ? "danger" : "neutral"}
        />
        <StatTile
          label="ממתינים לאישורך"
          value={review.length + unassigned.length}
          note={unassigned.length ? `${unassigned.length} לא שויכו` : undefined}
          tone={review.length + unassigned.length ? "warning" : "neutral"}
        />
      </div>

      {overdueItems.length ? (
        <Card className="mb-6 border-danger/30">
          <CardTitle>טרם התקבלו</CardTitle>
          <p className="-mt-2 mb-4 text-sm text-muted">
            יועצים שקיבלו בקשה לחתימה לפני {daysLabel(settings.reminderAfterDays)} או יותר ועוד לא החזירו טופס חתום.
          </p>
          <OverdueList items={overdueItems} sendMode={settings.sendMode} />
        </Card>
      ) : null}

      {review.length || unassigned.length ? (
        <Card className="mb-6">
          <CardTitle action={<LinkButton href="/inbox" size="sm" variant="outline">לכל הקבצים</LinkButton>}>
            טפסים שהתקבלו וממתינים לאישורך
          </CardTitle>
          <ul className="flex flex-col divide-y divide-line">
            {review.slice(0, 8).map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <Link href={`/projects/${f.projectId}/consultants/${f.consultantId}`} className="font-medium hover:text-primary">
                    {f.consultantRole}
                    {f.consultantName ? ` - ${f.consultantName}` : ""}
                  </Link>
                  <p className="text-sm text-muted">
                    {f.projectName} · <bdi>{f.fileName}</bdi> · {formatDateTime(f.receivedAt)}
                  </p>
                </div>
                <LinkButton href={`/projects/${f.projectId}/consultants/${f.consultantId}`} size="sm" variant="secondary">
                  לבדיקה
                </LinkButton>
              </li>
            ))}
            {unassigned.length ? (
              <li className="py-2.5 text-sm">
                <Link href="/inbox" className="font-medium text-warning underline">
                  {unassigned.length} קבצים התקבלו ולא שויכו ליועץ
                </Link>
              </li>
            ) : null}
          </ul>
        </Card>
      ) : null}

      <h2 className="mb-3 text-lg font-bold">פרויקטים</h2>
      {projects.length === 0 ? (
        <EmptyState title="עדיין אין פרויקטים" action={<LinkButton href="/projects/new">יצירת פרויקט ראשון</LinkButton>}>
          פרויקט מרכז את היועצים, הצ&apos;קליסטים והטפסים לחתימה של בניין אחד.
        </EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => {
            const rows = byProject.get(p.id) ?? [];
            const s = projectStats(rows, settings.reminderAfterDays, now);
            const pace = projectPace(rows, now);
            const targetIn = daysUntil(p.targetDate, now);
            return (
              <Link
                key={p.id}
                href={`/projects/${p.id}`}
                className="group rounded-2xl border border-line bg-surface p-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold group-hover:text-primary">{p.name}</p>
                    <p className="text-sm text-muted">{[p.address, p.authorityName].filter(Boolean).join(" · ")}</p>
                  </div>
                  <span className="shrink-0 text-lg font-semibold">{s.percent}%</span>
                </div>
                <ProgressBar value={s.approved} max={Math.max(s.total, 1)} label={`התקדמות ${p.name}`} className="mt-3" />
                <p className="mt-3 text-sm text-muted">
                  {s.approved}/{s.total} אושרו
                  {s.waiting ? ` · ${s.waiting} ממתינים לחתימה` : ""}
                  {s.overdue ? <span className="text-danger"> · {s.overdue} טרם התקבלו</span> : null}
                  {s.received ? <span className="text-warning"> · {s.received} לאישורך</span> : null}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {p.targetDate ? `יעד: ${formatDate(p.targetDate)}${targetIn !== null && targetIn < 0 ? " (עבר)" : ""}` : ""}
                  {p.targetDate && pace.etaDate && s.approved < s.total ? " · " : ""}
                  {pace.etaDate && s.approved < s.total ? `צפי בקצב הנוכחי: ${formatDate(pace.etaDate)}` : ""}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
