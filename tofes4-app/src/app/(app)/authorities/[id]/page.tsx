import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteAuthority, runResearch } from "@/app/actions/authorities";
import { ApplyToProject } from "@/components/apply-to-project";
import { EditAuthorityForm } from "@/components/authority-form";
import { ConfirmButton } from "@/components/confirm-button";
import { ContactActions, type ProjectContext } from "@/components/contact-actions";
import { ProfileEditor } from "@/components/profile-editor";
import { Badge, Button, Card, CardTitle, EmptyState, LinkButton, Notice, PageHeader } from "@/components/ui";
import { isClaudeConfigured } from "@/lib/config";
import { getAuthority, getSettings, listAuthorityProjects, listResearchRuns } from "@/lib/data";
import { formatDate, formatDateTime } from "@/lib/format";
import { mailtoLink, telLink } from "@/lib/phone";
import type { Contact } from "@/lib/research/schema";

export const metadata: Metadata = { title: "רשות" };

const RUN_STATUS: Record<string, string> = {
  running: "בתהליך",
  done: "ממתין לאישור",
  error: "נכשל",
  approved: "אושר",
  discarded: "בוטל",
};

function contactOrder(c: Contact): number {
  if (c.isForm4Contact) return 0;
  if (c.isBuildingInspector) return 1;
  return 2;
}

export default async function AuthorityPage({ params, searchParams }: PageProps<"/authorities/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const projectFromQuery = typeof sp.project === "string" ? sp.project : undefined;
  const editing = sp.edit === "1";
  const authority = await getAuthority(id);
  if (!authority) notFound();
  const [projects, runs, settings] = await Promise.all([listAuthorityProjects(id), listResearchRuns(id), getSettings()]);
  const p = authority.profile;
  const d = p.department;
  const projectContexts: ProjectContext[] = projects.map((x) => ({
    id: x.id,
    name: x.name,
    address: x.address,
    permitNumber: x.permitNumber,
  }));
  const contacts = [...p.contacts].sort((a, b) => contactOrder(a) - contactOrder(b));
  const pendingRun = runs.find((r) => r.status === "running" || r.status === "done");
  const researchAction = async () => {
    "use server";
    await runResearch(id, projectFromQuery ?? null);
  };

  if (editing) {
    return (
      <>
        <PageHeader back={{ href: `/authorities/${id}`, label: authority.name }} title="עריכת המידע של הרשות" />
        <ProfileEditor initial={p} mode={{ kind: "edit", authorityId: id }} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        back={{ href: "/authorities", label: "רשויות" }}
        title={authority.name}
        subtitle={
          <span className="flex flex-wrap gap-x-3">
            {authority.websiteUrl ? (
              <a href={authority.websiteUrl} target="_blank" rel="noopener noreferrer" className="ltr text-primary hover:underline">
                {authority.websiteUrl}
              </a>
            ) : null}
            <span>{authority.lastResearchAt ? `נסרק ב-${formatDate(authority.lastResearchAt)}` : "עוד לא נסרק"}</span>
          </span>
        }
        actions={
          <>
            <LinkButton href={`/authorities/${id}?edit=1`} variant="outline" size="sm">
              עריכת המידע
            </LinkButton>
            {authority.websiteUrl && isClaudeConfigured() ? (
              <form action={researchAction}>
                <Button type="submit" size="sm">
                  {authority.lastResearchAt ? "סריקה מחדש" : "סריקת האתר עם Claude"}
                </Button>
              </form>
            ) : null}
          </>
        }
      />

      {pendingRun ? (
        <Notice tone={pendingRun.status === "done" ? "warning" : "info"} className="mb-6">
          {pendingRun.status === "done" ? "יש תוצאות סריקה שממתינות לאישורך. " : "סריקה של האתר בתהליך. "}
          <Link href={`/authorities/${id}/research/${pendingRun.id}`} className="font-medium underline">
            {pendingRun.status === "done" ? "לבדיקה ואישור" : "לצפייה בהתקדמות"}
          </Link>
        </Notice>
      ) : null}

      {p.summary ? (
        <Card className="mb-6">
          <p className="whitespace-pre-line leading-relaxed">{p.summary}</p>
        </Card>
      ) : null}

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>מחלקת ההנדסה</CardTitle>
          {d.name || d.address || d.phone || d.email || d.receptionHours ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {d.name ? (
                <>
                  <dt className="text-muted">שם</dt>
                  <dd>{d.name}</dd>
                </>
              ) : null}
              {d.address ? (
                <>
                  <dt className="text-muted">כתובת</dt>
                  <dd>{d.address}</dd>
                </>
              ) : null}
              {d.receptionHours ? (
                <>
                  <dt className="text-muted">קבלת קהל</dt>
                  <dd className="whitespace-pre-line">{d.receptionHours}</dd>
                </>
              ) : null}
              {d.phone ? (
                <>
                  <dt className="text-muted">טלפון</dt>
                  <dd>
                    <a href={telLink(d.phone)} className="ltr text-primary hover:underline">
                      {d.phone}
                    </a>
                  </dd>
                </>
              ) : null}
              {d.email ? (
                <>
                  <dt className="text-muted">מייל</dt>
                  <dd>
                    <a href={mailtoLink(d.email)} className="ltr break-all text-primary hover:underline">
                      {d.email}
                    </a>
                  </dd>
                </>
              ) : null}
              {d.website ? (
                <>
                  <dt className="text-muted">דף באתר</dt>
                  <dd>
                    <a href={d.website} target="_blank" rel="noopener noreferrer" className="ltr block truncate text-primary hover:underline">
                      {d.website}
                    </a>
                  </dd>
                </>
              ) : null}
            </dl>
          ) : (
            <p className="text-sm text-muted">אין עדיין פרטים. סרקו את אתר הרשות או הוסיפו אותם ידנית בעריכת המידע.</p>
          )}
          {d.notes ? <p className="mt-3 text-sm text-muted">{d.notes}</p> : null}
        </Card>

        <Card>
          <CardTitle>משרדים</CardTitle>
          {p.offices.length ? (
            <ul className="flex flex-col divide-y divide-line text-sm">
              {p.offices.map((o, i) => (
                <li key={i} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="font-medium">{o.name}</p>
                  {o.address ? <p>{o.address}</p> : null}
                  {o.receptionHours ? <p className="whitespace-pre-line text-muted">{o.receptionHours}</p> : null}
                  <p className="flex flex-wrap gap-x-3">
                    {o.phone ? (
                      <a href={telLink(o.phone)} className="ltr text-primary">
                        {o.phone}
                      </a>
                    ) : null}
                    {o.email ? (
                      <a href={mailtoLink(o.email)} className="ltr text-primary">
                        {o.email}
                      </a>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">לא נמצאו משרדים נוספים.</p>
          )}
        </Card>
      </div>

      <Card className="mb-6">
        <CardTitle>אנשי קשר ומפקחי בנייה</CardTitle>
        {contacts.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {contacts.map((c, i) => (
              <li key={i} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0 text-sm">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{c.name || "ללא שם"}</span>
                    {c.isForm4Contact ? <Badge tone="primary">טופס 4</Badge> : null}
                    {c.isBuildingInspector ? <Badge tone="info">מפקח/ת בנייה</Badge> : null}
                  </p>
                  <p className="text-muted">{[c.role, c.department, c.area ? `אזור: ${c.area}` : ""].filter(Boolean).join(" · ")}</p>
                  <p className="flex flex-wrap gap-x-3 text-muted">
                    {c.mobile ? <span className="ltr">{c.mobile}</span> : null}
                    {c.phone ? <span className="ltr">{c.phone}</span> : null}
                    {c.email ? <span className="ltr">{c.email}</span> : null}
                  </p>
                  {c.receptionHours ? <p className="text-muted">קבלה: {c.receptionHours}</p> : null}
                </div>
                <ContactActions
                  name={c.name}
                  phone={c.phone}
                  mobile={c.mobile}
                  email={c.email}
                  projects={projectContexts}
                  defaultProjectId={projectFromQuery}
                  senderName={settings.senderName}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="אין אנשי קשר">סרקו את אתר הרשות או הוסיפו אנשי קשר בעריכת המידע.</EmptyState>
        )}
      </Card>

      <Card className="mb-6">
        <CardTitle action={<ApplyToProject projects={projects.map((x) => ({ id: x.id, name: x.name }))} />}>
          יועצים, טפסים וצ&apos;קליסטים
        </CardTitle>
        {p.consultants.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {p.consultants.map((c, i) => (
              <li key={i} className="rounded-xl border border-line p-4 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {c.role}
                  <Badge tone={c.basis === "website" ? "success" : "neutral"}>{c.basis === "website" ? "מאתר הרשות" : "כללי"}</Badge>
                </p>
                {c.formTitle ? (
                  <p className="mt-1">
                    {c.formUrl ? (
                      <a href={c.formUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                        {c.formTitle}
                      </a>
                    ) : (
                      c.formTitle
                    )}
                  </p>
                ) : null}
                {c.checklist.length ? (
                  <ul className="mt-2 list-disc ps-5 text-muted">
                    {c.checklist.map((item, j) => (
                      <li key={j}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="אין עדיין רשימת יועצים לרשות הזו" />
        )}
      </Card>

      {p.generalRequirements.length || p.forms.length ? (
        <div className="mb-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardTitle>דרישות כלליות</CardTitle>
            {p.generalRequirements.length ? (
              <ul className="list-disc ps-5 text-sm">
                {p.generalRequirements.map((r, i) => (
                  <li key={i}>{r.text}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">לא נמצאו.</p>
            )}
          </Card>
          <Card>
            <CardTitle>טפסים באתר הרשות</CardTitle>
            {p.forms.length ? (
              <ul className="flex flex-col gap-1.5 text-sm">
                {p.forms.map((f, i) => (
                  <li key={i}>
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                      {f.title || f.url}
                    </a>
                    {f.consultantRole ? <span className="text-muted"> · {f.consultantRole}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">לא נמצאו.</p>
            )}
          </Card>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>פרטי הרשות</CardTitle>
          <EditAuthorityForm
            authorityId={id}
            values={{ name: authority.name, websiteUrl: authority.websiteUrl, extraDomains: authority.extraDomains }}
          />
          <div className="mt-4 border-t border-line pt-4">
            <ConfirmButton
              action={deleteAuthority.bind(null, id)}
              title={`למחוק את ${authority.name}?`}
              description="המידע שנאסף על הרשות יימחק. הפרויקטים שלה יישארו, בלי רשות משויכת."
              danger
              variant="ghost"
            >
              מחיקת הרשות
            </ConfirmButton>
          </div>
        </Card>
        <Card>
          <CardTitle>סריקות</CardTitle>
          {runs.length ? (
            <ul className="flex flex-col divide-y divide-line text-sm">
              {runs.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                  <Link href={`/authorities/${id}/research/${r.id}`} className="hover:text-primary">
                    {formatDateTime(r.startedAt)}
                  </Link>
                  <Badge tone={r.status === "approved" ? "success" : r.status === "error" ? "danger" : r.status === "done" ? "warning" : "neutral"}>
                    {RUN_STATUS[r.status] ?? r.status}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">עוד לא בוצעו סריקות.</p>
          )}
        </Card>
      </div>
    </>
  );
}
