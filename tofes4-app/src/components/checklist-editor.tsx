"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import {
  addChecklistItem,
  deleteChecklistItem,
  toggleChecklistItem,
  updateChecklistItem,
} from "@/app/actions/consultants";
import { Button, cn, Input, ProgressBar } from "./ui";

interface Item {
  id: string;
  text: string;
  done: boolean;
}

export function ChecklistEditor({ consultantId, items }: { consultantId: string; items: Item[] }) {
  const [optimistic, setOptimistic] = useOptimistic(items, (state, change: { id: string; done: boolean }) =>
    state.map((it) => (it.id === change.id ? { ...it, done: change.done } : it)),
  );
  const [, startTransition] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);
  const [addState, addAction, adding] = useActionState(
    (prev: Awaited<ReturnType<typeof addChecklistItem>>, fd: FormData) => addChecklistItem(consultantId, prev, fd),
    undefined,
  );

  const done = optimistic.filter((i) => i.done).length;
  const total = optimistic.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <ProgressBar value={done} max={Math.max(total, 1)} label="התקדמות הצ'קליסט" tone={total && done === total ? "success" : "primary"} />
        <span className="shrink-0 text-sm font-medium tabular-nums">
          {done}/{total}
        </span>
      </div>

      {total === 0 ? <p className="text-sm text-muted">אין סעיפים. הוסיפו את מה שצריך לבצע לפני שהיועץ חותם.</p> : null}

      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {optimistic.map((item) => (
          <li key={item.id} className="flex items-start gap-3 px-3 py-2.5">
            <input
              type="checkbox"
              id={`item-${item.id}`}
              checked={item.done}
              onChange={(e) => {
                const checked = e.target.checked;
                startTransition(async () => {
                  setOptimistic({ id: item.id, done: checked });
                  await toggleChecklistItem(item.id, checked);
                });
              }}
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-primary)]"
            />
            {editing === item.id ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = String(new FormData(e.currentTarget).get("text") ?? "");
                  startTransition(async () => {
                    await updateChecklistItem(item.id, text);
                    setEditing(null);
                  });
                }}
              >
                <Input name="text" defaultValue={item.text} autoFocus aria-label="עריכת סעיף" />
                <Button type="submit" size="sm">
                  שמירה
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                  ביטול
                </Button>
              </form>
            ) : (
              <>
                <label
                  htmlFor={`item-${item.id}`}
                  className={cn("flex-1 cursor-pointer text-sm leading-6", item.done && "text-muted line-through")}
                >
                  {item.text}
                </label>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    className="rounded px-2 text-xs text-muted hover:bg-gray-100 hover:text-ink"
                    onClick={() => setEditing(item.id)}
                  >
                    עריכה
                  </button>
                  <button
                    type="button"
                    className="rounded px-2 text-xs text-muted hover:bg-danger-soft hover:text-danger"
                    onClick={() => startTransition(() => deleteChecklistItem(item.id))}
                    aria-label={`מחיקת הסעיף ${item.text}`}
                  >
                    מחיקה
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>

      {/* React resets the form after the action completes. */}
      <form action={addAction} className="flex gap-2">
        <Input name="text" placeholder="סעיף חדש, למשל: התקבל אישור בודק חשמל" aria-label="סעיף חדש" maxLength={500} />
        <Button type="submit" variant="secondary" disabled={adding}>
          הוספה
        </Button>
      </form>
      {addState?.error ? <p className="text-sm text-danger">{addState.error}</p> : null}
    </div>
  );
}
