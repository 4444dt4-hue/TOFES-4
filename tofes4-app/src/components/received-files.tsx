"use client";

import { useState, useTransition } from "react";
import {
  approveReceivedFile,
  assignReceivedFile,
  deleteReceivedFile,
  rejectReceivedFile,
} from "@/app/actions/consultants";
import { ConfirmDialog } from "./confirm-dialog";
import { Badge, Button, buttonClass, Input, Select } from "./ui";

export interface FileView {
  id: string;
  fileName: string;
  size: string;
  receivedAt: string;
  source: "upload" | "whatsapp" | "email" | "manual";
  sender: string;
  note: string;
  match: "token" | "sender" | "ambiguous" | "none" | "manual";
  status: "new" | "accepted" | "rejected";
  consultantLabel?: string;
  projectName?: string;
}

export interface AssignOption {
  id: string;
  label: string;
  group: string;
}

const SOURCE_LABEL = { upload: "קישור העלאה", whatsapp: "וואטסאפ", email: "מייל", manual: "הועלה ידנית" } as const;

function FileRow({ file, assignOptions, allowApprove }: { file: FileView; assignOptions?: AssignOption[]; allowApprove: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [target, setTarget] = useState("");

  const run = (fn: () => Promise<{ ok: boolean; error?: string } | void>) =>
    startTransition(async () => {
      setError(null);
      const r = await fn();
      if (r && !r.ok) setError(r.error ?? "שגיאה");
    });

  const groups = new Map<string, AssignOption[]>();
  for (const o of assignOptions ?? []) groups.set(o.group, [...(groups.get(o.group) ?? []), o]);

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <a href={`/api/files/${file.id}`} target="_blank" rel="noopener" className="font-medium break-all text-primary hover:underline">
            {file.fileName}
          </a>
          <p className="mt-0.5 text-xs text-muted">
            {file.receivedAt} · {SOURCE_LABEL[file.source]}
            {file.sender ? ` · ${file.sender}` : ""} · {file.size}
          </p>
          {file.consultantLabel ? (
            <p className="mt-1 text-sm">
              {file.consultantLabel}
              {file.projectName ? <span className="text-muted"> · {file.projectName}</span> : null}
            </p>
          ) : null}
          {file.note ? <p className="mt-1 text-sm text-muted">״{file.note}״</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {file.match === "ambiguous" && file.status === "new" ? <Badge tone="warning">שויך אוטומטית - כדאי לוודא</Badge> : null}
          {file.status === "accepted" ? <Badge tone="success">אושר</Badge> : null}
          {file.status === "rejected" ? <Badge tone="danger">נדחה</Badge> : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <a href={`/api/files/${file.id}`} target="_blank" rel="noopener" className={buttonClass("outline", "sm")}>
          צפייה
        </a>
        {allowApprove && file.status === "new" ? (
          <>
            <Button size="sm" onClick={() => run(() => approveReceivedFile(file.id))} disabled={pending}>
              אישור הטופס
            </Button>
            <Button size="sm" variant="outline" onClick={() => setRejectOpen(true)} disabled={pending}>
              דחייה
            </Button>
          </>
        ) : null}
        {assignOptions ? (
          <div className="flex flex-wrap items-center gap-2">
            <Select value={target} onChange={(e) => setTarget(e.target.value)} className="h-8 w-auto max-w-72 text-sm" aria-label="שיוך ליועץ">
              <option value="">{file.consultantLabel ? "העברה ליועץ אחר..." : "שיוך ליועץ..."}</option>
              {[...groups.entries()].map(([group, options]) => (
                <optgroup key={group} label={group}>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
            <Button size="sm" variant="secondary" disabled={!target || pending} onClick={() => run(() => assignReceivedFile(file.id, target))}>
              שיוך
            </Button>
          </div>
        ) : null}
        <Button size="sm" variant="ghost" onClick={() => setDeleteOpen(true)} disabled={pending}>
          מחיקה
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      <ConfirmDialog
        open={rejectOpen}
        title="לדחות את הקובץ?"
        confirmLabel="דחייה"
        danger
        pending={pending}
        onClose={() => setRejectOpen(false)}
        onConfirm={() =>
          run(async () => {
            const r = await rejectReceivedFile(file.id, reason);
            setRejectOpen(false);
            return r;
          })
        }
      >
        <p className="mb-3">אחרי הדחייה אפשר לשלוח ליועץ בקשה חוזרת.</p>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="סיבה (לא חובה), למשל: חסרה חתימה" />
      </ConfirmDialog>
      <ConfirmDialog
        open={deleteOpen}
        title="למחוק את הקובץ?"
        confirmLabel="מחיקה"
        danger
        pending={pending}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() =>
          run(async () => {
            await deleteReceivedFile(file.id);
            setDeleteOpen(false);
          })
        }
      >
        הקובץ יימחק לצמיתות.
      </ConfirmDialog>
    </li>
  );
}

export function ReceivedFilesList({
  files,
  assignOptions,
  allowApprove = true,
}: {
  files: FileView[];
  assignOptions?: AssignOption[];
  allowApprove?: boolean;
}) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {files.map((f) => (
        <FileRow key={f.id} file={f} assignOptions={assignOptions} allowApprove={allowApprove} />
      ))}
    </ul>
  );
}
