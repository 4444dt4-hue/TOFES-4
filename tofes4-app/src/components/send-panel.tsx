"use client";

import { useState, useTransition } from "react";
import { recordManualSend, sendRequest } from "@/app/actions/consultants";
import type { ChannelResult } from "@/lib/workflow";
import { ConfirmDialog } from "./confirm-dialog";
import { Button, buttonClass, cn } from "./ui";

export interface SendPanelProps {
  consultantId: string;
  who: string;
  sendMode: "auto" | "manual";
  checklistDone: number;
  checklistTotal: number;
  hasPhone: boolean;
  hasEmail: boolean;
  approved: boolean;
  /** true when a request was already sent (so this is a reminder) */
  reminder: boolean;
  manual: { whatsapp: string | null; email: string | null };
  compact?: boolean;
}

const CHANNEL_LABEL = { whatsapp: "וואטסאפ", email: "מייל" } as const;

function ManualLink({
  href,
  channel,
  consultantId,
  reminder,
  onSent,
}: {
  href: string;
  channel: "whatsapp" | "email";
  consultantId: string;
  reminder: boolean;
  onSent: (message: string) => void;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClass(channel === "whatsapp" ? "whatsapp" : "outline", "sm")}
      onClick={() => {
        void recordManualSend(consultantId, channel, reminder).then((r) =>
          onSent(r.ok ? `סומן כנשלח ב${CHANNEL_LABEL[channel]}` : r.error),
        );
      }}
    >
      {channel === "whatsapp" ? "שליחה בוואטסאפ" : "שליחה במייל"}
    </a>
  );
}

export function SendPanel(props: SendPanelProps) {
  const { consultantId, who, sendMode, checklistDone, checklistTotal, hasPhone, hasEmail, approved, reminder, manual, compact } = props;
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [results, setResults] = useState<ChannelResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (approved) return null;

  const checklistComplete = checklistDone >= checklistTotal;
  const noContact = !hasPhone && !hasEmail;
  const blocked = !checklistComplete || noContact;
  const label = reminder ? "שליחה חוזרת" : "שליחה לחתימה";

  const blockedReason = !checklistComplete
    ? `יש להשלים את הצ'קליסט (${checklistDone}/${checklistTotal}) לפני השליחה`
    : noContact
      ? "חסרים טלפון ומייל ליועץ"
      : null;

  const channels = [hasPhone ? "וואטסאפ" : null, hasEmail ? "מייל" : null].filter(Boolean).join(" ו");

  return (
    <div className={cn("flex flex-col gap-2", compact && "items-end")}>
      {sendMode === "auto" ? (
        <>
          <Button
            size={compact ? "sm" : "md"}
            variant={reminder ? "secondary" : "primary"}
            disabled={blocked || pending}
            title={blockedReason ?? undefined}
            onClick={() => {
              setResults(null);
              setError(null);
              setOpen(true);
            }}
          >
            {pending ? "שולח..." : label}
          </Button>
          <ConfirmDialog
            open={open}
            title={reminder ? `לשלוח שוב ל${who}?` : `לשלוח בקשת חתימה ל${who}?`}
            confirmLabel={reminder ? "כן, לשלוח שוב" : "כן, לשלוח"}
            pending={pending}
            onClose={() => setOpen(false)}
            onConfirm={() =>
              startTransition(async () => {
                const r = await sendRequest(consultantId, reminder);
                setOpen(false);
                if (r.ok) setResults(r.results);
                else setError(r.error);
              })
            }
          >
            {reminder ? "תישלח תזכורת" : "תישלח בקשה"} ב{channels}, עם קישור להורדת הטופס ולהעלאת הטופס החתום.
          </ConfirmDialog>
        </>
      ) : blocked ? (
        <Button size={compact ? "sm" : "md"} disabled title={blockedReason ?? undefined}>
          {label}
        </Button>
      ) : (
        <div className="flex flex-wrap gap-2">
          {manual.whatsapp ? (
            <ManualLink href={manual.whatsapp} channel="whatsapp" consultantId={consultantId} reminder={reminder} onSent={setNote} />
          ) : null}
          {manual.email ? (
            <ManualLink href={manual.email} channel="email" consultantId={consultantId} reminder={reminder} onSent={setNote} />
          ) : null}
        </div>
      )}

      {!compact && blockedReason ? <p className="text-xs text-muted">{blockedReason}</p> : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {note ? <p className="text-sm text-success">{note}</p> : null}

      {results ? (
        <ul className="flex flex-col gap-2 rounded-xl bg-gray-50 p-3 text-sm" aria-live="polite">
          {results.map((r) => (
            <li key={r.channel} className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "font-medium",
                  r.status === "sent" && "text-success",
                  r.status === "failed" && "text-danger",
                  (r.status === "manual" || r.status === "skipped") && "text-muted",
                )}
              >
                {r.status === "sent" ? "✓" : r.status === "failed" ? "✗" : "•"} {CHANNEL_LABEL[r.channel]}:
              </span>
              <span className="text-muted">{r.message}</span>
              {r.link && (r.status === "manual" || r.status === "failed") ? (
                <ManualLink href={r.link} channel={r.channel} consultantId={consultantId} reminder={reminder} onSent={setNote} />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
