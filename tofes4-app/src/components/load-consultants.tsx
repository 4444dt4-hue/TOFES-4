"use client";

import { useState, useTransition } from "react";
import { loadConsultants } from "@/app/actions/projects";
import { Button } from "./ui";

export function LoadConsultants({ projectId, hasAuthorityList }: { projectId: string; hasAuthorityList: boolean }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (from: "authority" | "default") =>
    startTransition(async () => {
      const r = await loadConsultants(projectId, from);
      setMessage({ ok: r.ok, text: r.message });
    });
  return (
    <div className="flex flex-wrap items-center gap-2">
      {hasAuthorityList ? (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => run("authority")}>
          טעינת יועצים מרשימת הרשות
        </Button>
      ) : null}
      <Button size="sm" variant="outline" disabled={pending} onClick={() => run("default")}>
        טעינת רשימה כללית
      </Button>
      {message ? <span className={message.ok ? "text-sm text-success" : "text-sm text-danger"}>{message.text}</span> : null}
    </div>
  );
}
