import { formatDateTime } from "@/lib/format";
import { cn } from "./ui";

export interface EventView {
  id: string;
  type: string;
  channel: string | null;
  ok: boolean;
  message: string;
  createdAt: Date;
  who?: string;
}

const TYPE_LABEL: Record<string, string> = {
  sent: "נשלחה בקשה",
  reminder: "נשלחה תזכורת",
  send_failed: "השליחה נכשלה",
  delivery_failed: "המסירה נכשלה",
  received: "התקבל קובץ",
  receive_failed: "קבלת קובץ נכשלה",
  approved: "אושר",
  rejected: "נדחה",
  reopened: "נפתח מחדש",
  checklist_complete: "הצ'קליסט הושלם",
  inbound_text: "הודעה נכנסת",
  form_uploaded: "הועלה טופס",
};

const CHANNEL_LABEL: Record<string, string> = {
  whatsapp: "וואטסאפ",
  email: "מייל",
  upload: "קישור העלאה",
  manual: "ידני",
};

export function EventList({ events }: { events: EventView[] }) {
  if (!events.length) return <p className="text-sm text-muted">אין עדיין פעילות.</p>;
  return (
    <ol className="flex flex-col gap-3">
      {events.map((e) => (
        <li key={e.id} className="flex gap-3">
          <span
            aria-hidden
            className={cn(
              "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
              !e.ok ? "bg-danger" : e.type === "approved" ? "bg-success" : e.type === "received" ? "bg-warning" : "bg-primary",
            )}
          />
          <div className="min-w-0 text-sm">
            <p>
              <span className="font-medium">{TYPE_LABEL[e.type] ?? e.type}</span>
              {e.channel && CHANNEL_LABEL[e.channel] ? <span className="text-muted"> · {CHANNEL_LABEL[e.channel]}</span> : null}
              {e.who ? <span className="text-muted"> · {e.who}</span> : null}
            </p>
            {e.message ? <p className="break-words text-muted">{e.message}</p> : null}
            <p className="text-xs text-gray-400">{formatDateTime(e.createdAt)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
