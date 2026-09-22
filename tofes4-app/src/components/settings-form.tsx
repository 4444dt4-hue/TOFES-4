"use client";

import { useActionState, useState, useTransition } from "react";
import { saveSettings, sendTestEmail, type FormState } from "@/app/actions/settings";
import { Button, Field, Input, Notice } from "./ui";

export function SettingsForm({
  values,
}: {
  values: { sendMode: "auto" | "manual"; reminderAfterDays: number; senderName: string; ownerEmail: string; dailyDigest: boolean };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSettings, undefined);
  const [mode, setMode] = useState(values.sendMode);
  return (
    <form action={action} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium">אופן השליחה</legend>
        {(
          [
            ["auto", "אוטומטי מלא", "המערכת שולחת בעצמה בוואטסאפ (WhatsApp Cloud API) ובמייל, ומאשרת קבלה אוטומטית."],
            ["manual", "חצי אוטומטי", "המערכת מכינה את ההודעה ופותחת את הוואטסאפ או המייל שלכם, ואתם לוחצים שליחה."],
          ] as const
        ).map(([value, label, hint]) => (
          <label
            key={value}
            className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${mode === value ? "border-primary bg-primary-soft/40" : "border-line"}`}
          >
            <input
              type="radio"
              name="sendMode"
              value={value}
              checked={mode === value}
              onChange={() => setMode(value)}
              className="mt-1 accent-[var(--color-primary)]"
            />
            <span>
              <span className="block text-sm font-medium">{label}</span>
              <span className="block text-xs text-muted">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="התראה על טופס שלא התקבל אחרי (ימים)" htmlFor="reminderAfterDays">
          <Input id="reminderAfterDays" name="reminderAfterDays" type="number" min={1} max={60} defaultValue={values.reminderAfterDays} required />
        </Field>
        <Field label="שם השולח בהודעות" htmlFor="senderName">
          <Input id="senderName" name="senderName" defaultValue={values.senderName} required />
        </Field>
        <Field label="המייל שלך (להתראות)" htmlFor="ownerEmail" hint="לשם יישלחו התראות על טפסים שהתקבלו וסיכום יומי">
          <Input id="ownerEmail" name="ownerEmail" type="email" dir="ltr" defaultValue={values.ownerEmail} />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" name="dailyDigest" defaultChecked={values.dailyDigest} className="h-4 w-4 accent-[var(--color-primary)]" />
          סיכום יומי במייל (טפסים שטרם התקבלו)
        </label>
      </div>
      {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {state?.ok ? <Notice tone="success">{state.message}</Notice> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "שומר..." : "שמירת ההגדרות"}
        </Button>
      </div>
    </form>
  );
}

export function TestEmailButton() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await sendTestEmail();
            setMessage({ ok: r.ok, text: r.message });
          })
        }
      >
        {pending ? "שולח..." : "שליחת מייל בדיקה"}
      </Button>
      {message ? <span className={message.ok ? "text-sm text-success" : "text-sm text-danger"}>{message.text}</span> : null}
    </span>
  );
}
