"use client";

import { useActionState } from "react";
import { createAuthority, updateAuthority, type FormState } from "@/app/actions/authorities";
import { Button, Field, Input, Notice } from "./ui";

export function NewAuthorityForm({ claudeConfigured }: { claudeConfigured: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createAuthority, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="כתובת האתר של הרשות" htmlFor="websiteUrl" hint="האתר של העירייה, המועצה או הוועדה המקומית">
        <Input id="websiteUrl" name="websiteUrl" dir="ltr" placeholder="https://www.example.muni.il" />
      </Field>
      <Field label="שם הרשות" htmlFor="name" hint="אם לא יוזן, יילקח מהאתר">
        <Input id="name" name="name" placeholder="למשל: עיריית חיפה" />
      </Field>
      <Field label="אתרים נוספים (לא חובה)" htmlFor="extraDomains" hint="מופרדים בפסיק">
        <Input id="extraDomains" name="extraDomains" dir="ltr" />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="research" defaultChecked={claudeConfigured} disabled={!claudeConfigured} className="h-4 w-4 accent-[var(--color-primary)]" />
        לסרוק עכשיו את האתר עם Claude
      </label>
      {!claudeConfigured ? <p className="text-xs text-muted">הסריקה דורשת מפתח API של Claude (ANTHROPIC_API_KEY).</p> : null}
      {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "שומר..." : "הוספת רשות"}
      </Button>
    </form>
  );
}

export function EditAuthorityForm({
  authorityId,
  values,
}: {
  authorityId: string;
  values: { name: string; websiteUrl: string; extraDomains: string };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>((prev, fd) => updateAuthority(authorityId, prev, fd), undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="שם הרשות" htmlFor="name">
        <Input id="name" name="name" defaultValue={values.name} />
      </Field>
      <Field label="כתובת האתר" htmlFor="websiteUrl">
        <Input id="websiteUrl" name="websiteUrl" dir="ltr" defaultValue={values.websiteUrl} />
      </Field>
      <Field label="אתרים נוספים" htmlFor="extraDomains" hint="מופרדים בפסיק">
        <Input id="extraDomains" name="extraDomains" dir="ltr" defaultValue={values.extraDomains} />
      </Field>
      {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {state?.ok ? <Notice tone="success">{state.message}</Notice> : null}
      <Button type="submit" size="sm" variant="outline" disabled={pending} className="w-fit">
        {pending ? "שומר..." : "שמירה"}
      </Button>
    </form>
  );
}
