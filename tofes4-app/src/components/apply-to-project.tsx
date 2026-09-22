"use client";

import { useState, useTransition } from "react";
import { loadConsultants } from "@/app/actions/projects";
import { Button, Select } from "./ui";

export function ApplyToProject({ projects }: { projects: { id: string; name: string }[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  if (!projects.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="h-8 w-auto text-sm" aria-label="פרויקט">
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
      <Button
        size="sm"
        variant="secondary"
        disabled={pending || !projectId}
        onClick={() =>
          startTransition(async () => {
            const r = await loadConsultants(projectId, "authority");
            setMessage({ ok: r.ok, text: r.message });
          })
        }
      >
        הוספה לפרויקט
      </Button>
      {message ? <span className={message.ok ? "text-sm text-success" : "text-sm text-danger"}>{message.text}</span> : null}
    </div>
  );
}
