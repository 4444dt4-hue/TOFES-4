"use client";

import { useActionState, useId } from "react";
import { addConsultant, updateConsultant, type FormState } from "@/app/actions/consultants";
import { KNOWN_ROLES } from "@/lib/default-consultants";
import { Button, Field, Input, Textarea } from "./ui";

interface Values {
  role: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  formTitle: string;
  formUrl: string;
  notes: string;
}

const EMPTY: Values = { role: "", name: "", company: "", email: "", phone: "", formTitle: "", formUrl: "", notes: "" };

/** Add a consultant to a project (projectId) or edit one (consultantId). */
export function ConsultantForm({
  projectId,
  consultantId,
  values = EMPTY,
  submitLabel,
  full = false,
}: {
  projectId?: string;
  consultantId?: string;
  values?: Values;
  submitLabel?: string;
  full?: boolean;
}) {
  const listId = useId();
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    if (consultantId) return updateConsultant(consultantId, prev, fd);
    return addConsultant(projectId ?? "", prev, fd);
  }, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="תפקיד *" htmlFor={`${listId}-role`}>
          <Input id={`${listId}-role`} name="role" list={listId} defaultValue={values.role} required placeholder="למשל: יועץ בטיחות אש" />
          <datalist id={listId}>
            {KNOWN_ROLES.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Field>
        <Field label="שם" htmlFor={`${listId}-name`}>
          <Input id={`${listId}-name`} name="name" defaultValue={values.name} />
        </Field>
        <Field label="טלפון נייד" htmlFor={`${listId}-phone`} hint="לשליחה בוואטסאפ">
          <Input id={`${listId}-phone`} name="phone" type="tel" dir="ltr" defaultValue={values.phone} placeholder="050-0000000" />
        </Field>
        <Field label="מייל" htmlFor={`${listId}-email`}>
          <Input id={`${listId}-email`} name="email" type="email" dir="ltr" defaultValue={values.email} placeholder="name@example.com" />
        </Field>
        {full ? (
          <>
            <Field label="חברה / משרד" htmlFor={`${listId}-company`}>
              <Input id={`${listId}-company`} name="company" defaultValue={values.company} />
            </Field>
            <Field label="שם הטופס לחתימה" htmlFor={`${listId}-formTitle`}>
              <Input id={`${listId}-formTitle`} name="formTitle" defaultValue={values.formTitle} />
            </Field>
            <Field
              label="קישור לטופס באתר הרשות"
              htmlFor={`${listId}-formUrl`}
              hint="אם לא הועלה קובץ, הטופס יורד מהקישור הזה בזמן השליחה"
              className="sm:col-span-2"
            >
              <Input id={`${listId}-formUrl`} name="formUrl" type="url" dir="ltr" defaultValue={values.formUrl} placeholder="https://" />
            </Field>
            <Field label="הערות" htmlFor={`${listId}-notes`} className="sm:col-span-2">
              <Textarea id={`${listId}-notes`} name="notes" defaultValue={values.notes} />
            </Field>
          </>
        ) : (
          <>
            <input type="hidden" name="company" value={values.company} />
            <input type="hidden" name="formTitle" value={values.formTitle} />
            <input type="hidden" name="formUrl" value={values.formUrl} />
            <input type="hidden" name="notes" value={values.notes} />
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "שומר..." : (submitLabel ?? (consultantId ? "שמירה" : "הוספת יועץ"))}
        </Button>
        {state?.error ? (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        ) : null}
        {state?.ok && state.message ? <p className="text-sm text-success">{state.message}</p> : null}
      </div>
    </form>
  );
}
