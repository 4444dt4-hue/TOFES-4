"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { recordManualSend, sendRequest } from "@/app/actions/consultants";
import type { ChannelResult } from "@/lib/workflow";
import { ConfirmDialog } from "./confirm-dialog";
import { Button, buttonClass } from "./ui";

export interface OverdueItem {
  id: string;
  projectId: string;
  projectName: string;
  who: string;
  role: string;
  daysAgo: number;
  sendCount: number;
  channels: string;
  manual: { whatsapp: string | null; email: string | null };
}

function Row({ item, sendMode }: { item: OverdueItem; sendMode: "auto" | "manual" }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [results, setResults] = useState<ChannelResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const markManual = (channel: "whatsapp" | "email") =>
    void recordManualSend(item.id, channel, true).then((r) => (r.ok ? setDone(true) : setError(r.error)));

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/projects/${item.projectId}/consultants/${item.id}`} className="font-medium hover:text-primary">
            {item.who}
          </Link>
          <p className="text-sm text-muted">
            {item.projectName} · נשלח לפני {item.daysAgo} ימים
            {item.sendCount > 1 ? ` · ${item.sendCount} שליחות` : ""}
          </p>
        </div>
        {done ? (
          <span className="text-sm text-success">נשלח שוב</span>
        ) : sendMode === "auto" ? (
          <>
            <Button size="sm" onClick={() => setOpen(true)} disabled={pending}>
              {pending ? "שולח..." : "שליחה חוזרת"}
            </Button>
            <ConfirmDialog
              open={open}
              title={`לשלוח שוב ל${item.who}?`}
              confirmLabel="כן, לשלוח שוב"
              pending={pending}
              onClose={() => setOpen(false)}
              onConfirm={() =>
                startTransition(async () => {
                  const r = await sendRequest(item.id, true);
                  setOpen(false);
                  if (!r.ok) {
                    setError(r.error);
                    return;
                  }
                  setResults(r.results);
                  if (r.results.some((x) => x.status === "sent")) setDone(true);
                })
              }
            >
              תישלח תזכורת ב{item.channels} עם קישור להעלאת הטופס החתום.
            </ConfirmDialog>
          </>
        ) : (
          <div className="flex gap-2">
            {item.manual.whatsapp ? (
              <a href={item.manual.whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClass("whatsapp", "sm")} onClick={() => markManual("whatsapp")}>
                תזכורת בוואטסאפ
              </a>
            ) : null}
            {item.manual.email ? (
              <a href={item.manual.email} target="_blank" rel="noopener noreferrer" className={buttonClass("outline", "sm")} onClick={() => markManual("email")}>
                תזכורת במייל
              </a>
            ) : null}
          </div>
        )}
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {results?.some((r) => r.status !== "sent" && r.link) ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {results
            .filter((r) => r.status !== "sent" && r.link)
            .map((r) => (
              <a
                key={r.channel}
                href={r.link}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass(r.channel === "whatsapp" ? "whatsapp" : "outline", "sm")}
                onClick={() => markManual(r.channel)}
              >
                {r.channel === "whatsapp" ? "שליחה ידנית בוואטסאפ" : "שליחה ידנית במייל"}
              </a>
            ))}
          <span className="text-muted">{results.find((r) => r.status === "failed")?.message}</span>
        </div>
      ) : null}
    </li>
  );
}

export function OverdueList({ items, sendMode }: { items: OverdueItem[]; sendMode: "auto" | "manual" }) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {items.map((item) => (
        <Row key={item.id} item={item} sendMode={sendMode} />
      ))}
    </ul>
  );
}
