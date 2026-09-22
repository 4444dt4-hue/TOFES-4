import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { discardResearchRun, runResearch } from "@/app/actions/authorities";
import { ConfirmButton } from "@/components/confirm-button";
import { ProfileEditor } from "@/components/profile-editor";
import { ResearchRunner } from "@/components/research-runner";
import { Button, Card, LinkButton, Notice, PageHeader } from "@/components/ui";
import { getAuthority, getProject, getResearchRun } from "@/lib/data";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "סריקת אתר הרשות" };

export default async function ResearchPage({ params }: PageProps<"/authorities/[id]/research/[runId]">) {
  const { id, runId } = await params;
  const [authority, run] = await Promise.all([getAuthority(id), getResearchRun(runId)]);
  if (!authority || !run || run.authorityId !== id) notFound();
  const project = run.projectId ? await getProject(run.projectId) : null;

  const retry = async () => {
    "use server";
    await runResearch(id, run.projectId);
  };

  return (
    <>
      <PageHeader
        back={{ href: `/authorities/${id}`, label: authority.name }}
        title="סריקת אתר הרשות"
        subtitle={
          <span>
            <a href={run.url} target="_blank" rel="noopener noreferrer" className="ltr text-primary hover:underline">
              {run.url}
            </a>
            {" · "}
            {formatDateTime(run.startedAt)}
            {project ? ` · לפרויקט ${project.name}` : ""}
          </span>
        }
      />

      {run.status === "running" ? (
        <Card>
          <ResearchRunner runId={run.id} initialProgress={run.progress} />
          <div className="mt-4 border-t border-line pt-4">
            <ConfirmButton action={discardResearchRun.bind(null, run.id)} title="לעצור את הסריקה?" variant="ghost">
              עצירת הסריקה
            </ConfirmButton>
          </div>
        </Card>
      ) : null}

      {run.status === "error" ? (
        <Card>
          <Notice tone="danger" className="mb-4">
            הסריקה נכשלה: {run.error}
          </Notice>
          <form action={retry}>
            <Button type="submit">ניסיון נוסף</Button>
          </form>
        </Card>
      ) : null}

      {run.status === "discarded" ? (
        <Card>
          <p className="mb-4 text-sm text-muted">הסריקה הזו בוטלה.</p>
          <LinkButton href={`/authorities/${id}`} variant="outline">
            חזרה לרשות
          </LinkButton>
        </Card>
      ) : null}

      {(run.status === "done" || run.status === "approved") && run.result ? (
        <>
          {run.status === "done" ? (
            <Notice tone="info" className="mb-4">
              הסריקה הסתיימה. עברו על המידע, תקנו או הסירו מה שצריך, ואשרו. רק אחרי האישור המידע נשמר
              {project ? " ונוצרת רשימת היועצים בפרויקט" : ""}.
            </Notice>
          ) : (
            <Notice tone="success" className="mb-4">
              התוצאות אושרו{run.approvedAt ? ` ב-${formatDateTime(run.approvedAt)}` : ""}. אפשר לערוך אותן בדף הרשות.
            </Notice>
          )}
          {run.status === "done" ? (
            <ProfileEditor
              initial={run.result}
              mode={{ kind: "approve", runId: run.id, project: project ? { id: project.id, name: project.name } : null }}
            />
          ) : (
            <LinkButton href={`/authorities/${id}`}>למידע של הרשות</LinkButton>
          )}
        </>
      ) : null}
    </>
  );
}
