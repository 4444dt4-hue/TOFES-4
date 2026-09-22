import type { Metadata } from "next";
import { ReceivedFilesList, type AssignOption, type FileView } from "@/components/received-files";
import { SyncInboxButton } from "@/components/sync-inbox-button";
import { Card, CardTitle, EmptyState, PageHeader } from "@/components/ui";
import { isImapConfigured } from "@/lib/config";
import { getSettings, listAssignableConsultants, listFilesAwaitingReview, listUnassignedFiles, type FileWithContext } from "@/lib/data";
import { formatBytes, formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "קבצים שהתקבלו" };

function toView(f: FileWithContext): FileView {
  return {
    id: f.id,
    fileName: f.fileName,
    size: formatBytes(f.size),
    receivedAt: formatDateTime(f.receivedAt),
    source: f.source,
    sender: f.sender,
    note: f.note,
    match: f.match,
    status: f.status,
    consultantLabel: f.consultantRole ? `${f.consultantRole}${f.consultantName ? ` - ${f.consultantName}` : ""}` : undefined,
    projectName: f.projectName ?? undefined,
  };
}

export default async function InboxPage() {
  const [unassigned, review, consultants, settings] = await Promise.all([
    listUnassignedFiles(),
    listFilesAwaitingReview(),
    listAssignableConsultants(),
    getSettings(),
  ]);
  const options: AssignOption[] = consultants.map((c) => ({
    id: c.id,
    label: c.name ? `${c.role} - ${c.name}` : c.role,
    group: c.projectName,
  }));

  return (
    <>
      <PageHeader
        title="קבצים שהתקבלו"
        subtitle={
          isImapConfigured()
            ? settings.lastInboxSyncAt
              ? `המייל נבדק לאחרונה ${formatDateTime(settings.lastInboxSyncAt)}${settings.lastInboxSyncError ? " (עם שגיאה)" : ""}`
              : "המייל עוד לא נבדק"
            : "קבלת טפסים במייל עוד לא הוגדרה"
        }
        actions={isImapConfigured() ? <SyncInboxButton /> : null}
      />
      {settings.lastInboxSyncError ? (
        <p className="mb-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">בדיקת המייל האחרונה נכשלה: {settings.lastInboxSyncError}</p>
      ) : null}

      <Card className="mb-6">
        <CardTitle>לא שויכו ליועץ</CardTitle>
        <p className="-mt-2 mb-4 text-sm text-muted">
          קבצים שהגיעו ממספר או מכתובת שלא מוכרים במערכת. שייכו כל קובץ ליועץ הנכון.
        </p>
        {unassigned.length ? (
          <ReceivedFilesList files={unassigned.map(toView)} assignOptions={options} allowApprove={false} />
        ) : (
          <EmptyState title="אין קבצים לשיוך" />
        )}
      </Card>

      <Card>
        <CardTitle>ממתינים לאישורך</CardTitle>
        {review.length ? (
          <ReceivedFilesList files={review.map(toView)} assignOptions={options} />
        ) : (
          <EmptyState title="אין טפסים שממתינים לאישור" />
        )}
      </Card>
    </>
  );
}
