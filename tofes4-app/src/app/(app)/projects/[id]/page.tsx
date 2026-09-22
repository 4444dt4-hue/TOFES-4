import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteProject, setProjectArchived } from "@/app/actions/projects";
import { ConfirmButton } from "@/components/confirm-button";
import { ConsultantForm } from "@/components/consultant-form";
import { EventList } from "@/components/event-list";
import { LoadConsultants } from "@/components/load-consultants";
import { PaceChart } from "@/components/pace-chart";
import { SendPanel } from "@/components/send-panel";
import { StatTile } from "@/components/stat-tile";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardTitle, EmptyState, LinkButton, Notice, PageHeader, ProgressBar } from "@/components/ui";
import { isClaudeConfigured } from "@/lib/config";
import { getProject, getSettings, listConsultants, listProjectEvents } from "@/lib/data";
import { daysAgoLabel, daysLabel, daysUntil, formatDate } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { daysSince, displayStatus, israelDayKey, projectPace, projectStats } from "@/lib/progress";
import { buildManualLinks } from "@/lib/workflow";

export const metadata: Metadata = { title: "פרויקט" };

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  const project = await getProject(id);
  if (!project) notFound();
  const [settings, rows, events] = await Promise.all([getSettings(), listConsultants(id), listProjectEvents(id, 25)]);

  const now = new Date();
  const stats = projectStats(rows, settings.reminderAfterDays, now);
  const pace = projectPace(rows, now);
  const links = new Map(rows.map((c) => [c.id, buildManualLinks(c, project, settings.senderName, c.sendCount > 0)]));
  const targetIn = daysUntil(project.targetDate, now);
  const authority = project.authority;
  const hasAuthorityList = Boolean(authority?.profile.consultants.length);
  const today = israelDayKey(now);

  return (
    <>
      <PageHeader
        back={{ href: "/", label: "לוח בקרה" }}
        title={project.name}
        subtitle={
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            {project.address ? <span>{project.address}</span> : null}
            {authority ? (
              <Link href={`/authorities/${authority.id}`} className="text-primary hover:underline">
                {authority.name}
              </Link>
            ) : null}
            {project.permitNumber ? <span>היתר {project.permitNumber}</span> : null}
            {project.requestNumber ? <span>בקשה {project.requestNumber}</span> : null}
            {project.archived ? <span className="text-warning">בארכיון</span> : null}
          </span>
        }
        actions={
          <LinkButton href={`/projects/${id}/edit`} variant="outline" size="sm">
            עריכת פרטים
          </LinkButton>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatTile label="טפסים שאושרו" value={`${stats.approved}/${stats.total}`} note={`${stats.percent}%`} tone="success" />
        <StatTile label="ממתינים לחתימה" value={stats.waiting} />
        <StatTile label="טרם התקבלו" value={stats.overdue} note={`מעל ${daysLabel(settings.reminderAfterDays)}`} tone={stats.overdue ? "danger" : "neutral"} />
        <StatTile label="ממתינים לאישורך" value={stats.received} tone={stats.received ? "warning" : "neutral"} />
        <StatTile label="עוד לא נשלחו" value={stats.notSent} note={stats.readyToSend ? `${stats.readyToSend} מוכנים לשליחה` : undefined} />
      </div>

      <Card className="mb-6">
        <CardTitle>קצב ההתקדמות</CardTitle>
        <div className="mb-4 flex items-center gap-3">
          <ProgressBar value={stats.approved} max={Math.max(stats.total, 1)} label="טפסים שאושרו" />
          <span className="shrink-0 font-semibold">{stats.percent}%</span>
        </div>
        <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span>
            <span className="text-muted">קצב: </span>
            {pace.perWeek > 0 ? `${pace.perWeek.toFixed(1)} טפסים בשבוע` : "עדיין אין טפסים מאושרים"}
          </span>
          {stats.total > 0 && stats.approved === stats.total ? (
            <span className="font-medium text-success">כל הטפסים אושרו</span>
          ) : pace.etaDate ? (
            <span>
              <span className="text-muted">צפי לסיום: </span>
              {formatDate(pace.etaDate)} (בעוד {daysLabel(pace.etaDays ?? 0)})
            </span>
          ) : null}
          {project.targetDate ? (
            <span>
              <span className="text-muted">תאריך יעד: </span>
              {formatDate(project.targetDate)}
              {targetIn !== null ? (targetIn >= 0 ? ` (בעוד ${daysLabel(targetIn)})` : " (עבר)") : ""}
            </span>
          ) : null}
        </div>
        {pace.etaDate && project.targetDate && israelDayKey(pace.etaDate) > project.targetDate ? (
          <Notice tone="warning" className="mb-4">
            בקצב הנוכחי הטפסים יושלמו אחרי תאריך היעד. כדאי לשלוח תזכורות ליועצים שטרם החזירו.
          </Notice>
        ) : null}
        {stats.total > 0 && pace.series.length ? (
          <PaceChart
            points={pace.series}
            total={pace.total}
            approved={pace.approved}
            etaDate={pace.etaDate ? israelDayKey(pace.etaDate) : null}
            targetDate={project.targetDate}
            today={today}
          />
        ) : (
          <p className="text-sm text-muted">הגרף יופיע אחרי שתישלח הבקשה הראשונה לחתימה.</p>
        )}
      </Card>

      <Card className="mb-6">
        <CardTitle action={<LoadConsultants projectId={id} hasAuthorityList={hasAuthorityList} />}>יועצים וטפסים</CardTitle>
        {rows.length === 0 ? (
          <EmptyState title="עדיין אין יועצים בפרויקט">
            אפשר לטעון רשימה מהרשות (אחרי סריקת האתר שלה), רשימה כללית, או להוסיף יועצים אחד אחד.
          </EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {rows.map((c) => {
              const status = displayStatus(c, settings.reminderAfterDays, now);
              const l = links.get(c.id);
              return (
                <li key={c.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/projects/${id}/consultants/${c.id}`} className="font-semibold hover:text-primary">
                        {c.role}
                      </Link>
                      <StatusBadge status={status} />
                      {c.newFiles > 0 ? (
                        <Link href={`/projects/${id}/consultants/${c.id}`} className="text-xs font-medium text-warning underline">
                          {c.newFiles} קבצים לבדיקה
                        </Link>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-sm text-muted">
                      {[c.name, c.company].filter(Boolean).join(" · ") || "חסרים פרטי יועץ"}
                      {c.phone ? <span className="ltr"> · {formatPhone(c.phone)}</span> : null}
                      {c.email ? <span className="ltr"> · {c.email}</span> : null}
                    </p>
                    {c.lastSentAt && c.status !== "approved" ? (
                      <p className="mt-0.5 text-xs text-muted">
                        נשלח {daysAgoLabel(daysSince(c.lastSentAt, now))}
                        {c.sendCount > 1 ? ` · ${c.sendCount} שליחות` : ""}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex w-full items-center gap-2 md:w-44">
                    <ProgressBar
                      value={c.checklistDone}
                      max={Math.max(c.checklistTotal, 1)}
                      label={`צ'קליסט ${c.role}`}
                      tone={c.checklistTotal && c.checklistDone >= c.checklistTotal ? "success" : "primary"}
                    />
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {c.checklistDone}/{c.checklistTotal}
                    </span>
                  </div>
                  <div className="flex shrink-0 justify-end md:w-52">
                    {status === "received" ? (
                      <LinkButton href={`/projects/${id}/consultants/${c.id}`} size="sm" variant="secondary">
                        לבדיקה ואישור
                      </LinkButton>
                    ) : status === "checklist" ? (
                      <LinkButton href={`/projects/${id}/consultants/${c.id}`} size="sm" variant="outline">
                        השלמת צ&apos;קליסט
                      </LinkButton>
                    ) : status === "approved" ? null : (
                      <SendPanel
                        compact
                        consultantId={c.id}
                        who={c.name || c.role}
                        sendMode={settings.sendMode}
                        checklistDone={c.checklistDone}
                        checklistTotal={c.checklistTotal}
                        hasPhone={Boolean(c.phone.trim())}
                        hasEmail={Boolean(c.email.trim())}
                        approved={false}
                        reminder={c.sendCount > 0}
                        manual={{ whatsapp: l?.whatsapp ?? null, email: l?.email ?? null }}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <details className="mt-6 rounded-xl border border-line p-4">
          <summary className="cursor-pointer font-medium">הוספת יועץ</summary>
          <div className="mt-4">
            <ConsultantForm projectId={id} />
          </div>
        </details>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>הרשות</CardTitle>
          {authority ? (
            <div className="flex flex-col gap-3 text-sm">
              <p className="font-semibold">{authority.name}</p>
              {authority.profile.department.address || authority.profile.department.receptionHours ? (
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  {authority.profile.department.address ? (
                    <>
                      <dt className="text-muted">כתובת</dt>
                      <dd>{authority.profile.department.address}</dd>
                    </>
                  ) : null}
                  {authority.profile.department.receptionHours ? (
                    <>
                      <dt className="text-muted">קבלת קהל</dt>
                      <dd className="whitespace-pre-line">{authority.profile.department.receptionHours}</dd>
                    </>
                  ) : null}
                  {authority.profile.department.phone ? (
                    <>
                      <dt className="text-muted">טלפון</dt>
                      <dd>
                        <span className="ltr">{authority.profile.department.phone}</span>
                      </dd>
                    </>
                  ) : null}
                </dl>
              ) : (
                <p className="text-muted">
                  {authority.lastResearchAt ? "לא נמצאו פרטי מחלקת ההנדסה." : "אתר הרשות עוד לא נסרק."}
                  {!authority.lastResearchAt && !isClaudeConfigured() ? " (צריך להגדיר מפתח API של Claude)" : ""}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <LinkButton href={`/authorities/${authority.id}?project=${id}`} size="sm" variant="outline">
                  אנשי קשר, מפקחים וטפסים
                </LinkButton>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">
              לא שויכה רשות.{" "}
              <Link href={`/projects/${id}/edit`} className="text-primary underline">
                שיוך רשות
              </Link>
            </p>
          )}
        </Card>

        <Card>
          <CardTitle>פעילות אחרונה</CardTitle>
          <EventList
            events={events.map((e) => ({
              ...e,
              who: e.consultantRole ? (e.consultantName ? `${e.consultantRole} (${e.consultantName})` : e.consultantRole) : undefined,
            }))}
          />
        </Card>
      </div>

      <div className="mt-8 flex flex-wrap gap-2 border-t border-line pt-6">
        <ConfirmButton
          action={setProjectArchived.bind(null, id, !project.archived)}
          title={project.archived ? "להחזיר את הפרויקט מהארכיון?" : "להעביר את הפרויקט לארכיון?"}
          description={project.archived ? undefined : "הפרויקט יוסתר מלוח הבקרה ולא יישלחו עליו התראות."}
          variant="ghost"
        >
          {project.archived ? "החזרה מהארכיון" : "העברה לארכיון"}
        </ConfirmButton>
        <ConfirmButton
          action={deleteProject.bind(null, id)}
          title="למחוק את הפרויקט?"
          description="כל היועצים, הצ'קליסטים והקבצים של הפרויקט יימחקו לצמיתות."
          danger
          variant="ghost"
        >
          מחיקת הפרויקט
        </ConfirmButton>
      </div>
    </>
  );
}
