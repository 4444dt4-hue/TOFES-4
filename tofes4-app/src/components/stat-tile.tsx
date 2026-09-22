import type { ReactNode } from "react";
import { cn } from "./ui";

/** label · value · optional note. Proportional digits for the value (not tabular). */
export function StatTile({
  label,
  value,
  note,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: "neutral" | "danger" | "warning" | "success";
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
      <p className="text-sm text-muted">{label}</p>
      <p
        className={cn(
          "mt-1 text-2xl font-semibold",
          tone === "danger" && "text-danger",
          tone === "warning" && "text-warning",
          tone === "success" && "text-success",
        )}
      >
        {value}
      </p>
      {note ? <p className="mt-0.5 text-xs text-muted">{note}</p> : null}
    </div>
  );
}
