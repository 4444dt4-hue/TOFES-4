"use client";

import { useActionState, useState, type ReactNode } from "react";
import { createProject, updateProject, type FormState } from "@/app/actions/projects";
import { Button, Card, CardTitle, Field, Input, Notice, Select, Textarea } from "./ui";

export interface AuthorityOption {
  id: string;
  name: string;
  websiteUrl: string;
  consultantsCount: number;
}

interface ProjectValues {
  name: string;
  address: string;
  city: string;
  permitNumber: string;
  requestNumber: string;
  targetDate: string;
  notes: string;
  authorityId: string;
}

const EMPTY: ProjectValues = {
  name: "",
  address: "",
  city: "",
  permitNumber: "",
  requestNumber: "",
  targetDate: "",
  notes: "",
  authorityId: "",
};

function Radio({
  name,
  value,
  checked,
  onChange,
  disabled,
  children,
  hint,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (v: string) => void;
  disabled?: boolean;
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors ${
        checked ? "border-primary bg-primary-soft/40" : "border-line hover:bg-gray-50"
      } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="mt-1 accent-[var(--color-primary)]"
      />
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{children}</span>
        {hint ? <span className="text-xs text-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

function ProjectFields({ values }: { values: ProjectValues }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="שם הפרויקט *" htmlFor="name" className="sm:col-span-2">
        <Input id="name" name="name" required defaultValue={values.name} placeholder="למשל: הרצל 12 - בניין מגורים" />
      </Field>
      <Field label="כתובת" htmlFor="address">
        <Input id="address" name="address" defaultValue={values.address} />
      </Field>
      <Field label="עיר" htmlFor="city">
        <Input id="city" name="city" defaultValue={values.city} />
      </Field>
      <Field label="מספר היתר" htmlFor="permitNumber">
        <Input id="permitNumber" name="permitNumber" defaultValue={values.permitNumber} />
      </Field>
      <Field label="מספר בקשה (רישוי זמין)" htmlFor="requestNumber">
        <Input id="requestNumber" name="requestNumber" defaultValue={values.requestNumber} />
      </Field>
      <Field label="תאריך יעד לטופס 4" htmlFor="targetDate">
        <Input id="targetDate" name="targetDate" type="date" defaultValue={values.targetDate} />
      </Field>
      <Field label="הערות" htmlFor="notes" className="sm:col-span-2">
        <Textarea id="notes" name="notes" defaultValue={values.notes} className="min-h-16" />
      </Field>
    </div>
  );
}

export function NewProjectForm({ authorities, claudeConfigured }: { authorities: AuthorityOption[]; claudeConfigured: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createProject, undefined);
  const [authorityMode, setAuthorityMode] = useState<"existing" | "new" | "none">(authorities.length ? "existing" : "new");
  const [authorityId, setAuthorityId] = useState(authorities[0]?.id ?? "");
  const [newUrl, setNewUrl] = useState("");
  const selected = authorities.find((a) => a.id === authorityId);
  const canResearch =
    claudeConfigured && ((authorityMode === "new" && newUrl.trim() !== "") || (authorityMode === "existing" && Boolean(selected?.websiteUrl)));
  const hasAuthorityList = authorityMode === "existing" && (selected?.consultantsCount ?? 0) > 0;
  const [sourceChoice, setSource] = useState<string>("");
  const source =
    sourceChoice && !(sourceChoice === "research" && !canResearch) && !(sourceChoice === "authority" && !hasAuthorityList)
      ? sourceChoice
      : hasAuthorityList
        ? "authority"
        : canResearch
          ? "research"
          : "default";

  return (
    <form action={action} className="flex flex-col gap-6">
      <Card>
        <CardTitle>פרטי הפרויקט</CardTitle>
        <ProjectFields values={EMPTY} />
      </Card>

      <Card>
        <CardTitle>הרשות</CardTitle>
        <input type="hidden" name="authorityMode" value={authorityMode} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Radio name="authorityModeRadio" value="existing" checked={authorityMode === "existing"} onChange={() => setAuthorityMode("existing")} disabled={!authorities.length}>
            רשות קיימת
          </Radio>
          <Radio name="authorityModeRadio" value="new" checked={authorityMode === "new"} onChange={() => setAuthorityMode("new")}>
            רשות חדשה
          </Radio>
          <Radio name="authorityModeRadio" value="none" checked={authorityMode === "none"} onChange={() => setAuthorityMode("none")}>
            בלי רשות כרגע
          </Radio>
        </div>
        {authorityMode === "existing" ? (
          <Field label="בחירת רשות" htmlFor="authorityId" className="mt-4">
            <Select id="authorityId" name="authorityId" value={authorityId} onChange={(e) => setAuthorityId(e.target.value)}>
              {authorities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        {authorityMode === "new" ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="כתובת האתר של הרשות" htmlFor="authorityUrl" hint="למשל האתר של העירייה או של מחלקת ההנדסה">
              <Input id="authorityUrl" name="authorityUrl" dir="ltr" placeholder="https://www.example.muni.il" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} />
            </Field>
            <Field label="שם הרשות" htmlFor="authorityName" hint="אם לא יוזן, יילקח מהאתר">
              <Input id="authorityName" name="authorityName" placeholder="למשל: עיריית חיפה" />
            </Field>
            <Field label="אתרים נוספים של הרשות (לא חובה)" htmlFor="extraDomains" hint="למשל אתר נפרד של הוועדה המקומית. מופרדים בפסיק." className="sm:col-span-2">
              <Input id="extraDomains" name="extraDomains" dir="ltr" />
            </Field>
          </div>
        ) : null}
      </Card>

      <Card>
        <CardTitle>רשימת היועצים</CardTitle>
        <input type="hidden" name="source" value={source} />
        <div className="flex flex-col gap-3">
          <Radio
            name="sourceRadio"
            value="research"
            checked={source === "research"}
            onChange={setSource}
            disabled={!canResearch}
            hint={
              claudeConfigured
                ? "Claude יסרוק את אתר הרשות ויכין טפסים, צ'קליסט לכל יועץ, אנשי קשר ושעות קבלה - הכול יוצג לאישורך לפני השמירה."
                : "כדי לסרוק צריך להגדיר מפתח API של Claude (ANTHROPIC_API_KEY)."
            }
          >
            סריקת אתר הרשות עם Claude
          </Radio>
          {hasAuthorityList ? (
            <Radio name="sourceRadio" value="authority" checked={source === "authority"} onChange={setSource} hint={`${selected?.consultantsCount} יועצים עם צ'קליסטים, מהסריקה שאושרה`}>
              הרשימה המאושרת של {selected?.name}
            </Radio>
          ) : null}
          <Radio name="sourceRadio" value="default" checked={source === "default"} onChange={setSource} hint="רשימה נפוצה של יועצים עם צ'קליסט בסיסי, לעריכה">
            רשימה כללית
          </Radio>
          <Radio name="sourceRadio" value="none" checked={source === "none"} onChange={setSource}>
            בלי יועצים כרגע
          </Radio>
        </div>
      </Card>

      {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
      <div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "יוצר..." : source === "research" ? "יצירת הפרויקט והתחלת הסריקה" : "יצירת הפרויקט"}
        </Button>
      </div>
    </form>
  );
}

export function EditProjectForm({
  projectId,
  values,
  authorities,
}: {
  projectId: string;
  values: ProjectValues;
  authorities: AuthorityOption[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    (prev, fd) => updateProject(projectId, prev, fd),
    undefined,
  );
  return (
    <form action={action} className="flex flex-col gap-6">
      <Card>
        <CardTitle>פרטי הפרויקט</CardTitle>
        <ProjectFields values={values} />
        <Field label="רשות" htmlFor="authorityId" className="mt-4 sm:max-w-sm">
          <Select id="authorityId" name="authorityId" defaultValue={values.authorityId}>
            <option value="">ללא</option>
            {authorities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
      </Card>
      {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {state?.ok ? <Notice tone="success">{state.message}</Notice> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "שומר..." : "שמירה"}
        </Button>
      </div>
    </form>
  );
}
