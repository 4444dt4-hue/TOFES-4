"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { approveResearchRun, saveAuthorityProfile } from "@/app/actions/authorities";
import {
  emptyContact,
  type Contact,
  type ConsultantTemplate,
  type FormRef,
  type Office,
  type ResearchResult,
} from "@/lib/research/schema";
import { Badge, Button, Card, cn, Field, Input, Notice, Textarea } from "./ui";

/**
 * Review / edit screen for an authority's research result. Every item can be edited or
 * removed before it is saved; nothing is stored until the user approves.
 */

type Mode =
  | { kind: "approve"; runId: string; project: { id: string; name: string } | null }
  | { kind: "edit"; authorityId: string };

function Section({ title, count, children, defaultOpen = true }: { title: string; count?: number; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-2xl border border-line bg-surface shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-4">
        <span className="text-lg font-bold">
          {title}
          {count !== undefined ? <span className="ms-2 text-sm font-normal text-muted">({count})</span> : null}
        </span>
        <span aria-hidden className="text-muted transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="border-t border-line px-5 py-4">{children}</div>
    </details>
  );
}

function ItemCard({ children, onRemove, removeLabel = "הסרה" }: { children: ReactNode; onRemove: () => void; removeLabel?: string }) {
  return (
    <div className="relative rounded-xl border border-line p-4">
      <button
        type="button"
        onClick={onRemove}
        className="absolute end-3 top-3 rounded px-2 py-0.5 text-xs text-muted hover:bg-danger-soft hover:text-danger"
      >
        {removeLabel}
      </button>
      {children}
    </div>
  );
}

function Source({ url }: { url: string }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="ltr block truncate text-xs text-primary hover:underline" title={url}>
      מקור: {url}
    </a>
  );
}

export function ProfileEditor({ initial, mode }: { initial: ResearchResult; mode: Mode }) {
  const router = useRouter();
  const [data, setData] = useState<ResearchResult>(initial);
  const [applyToProject, setApplyToProject] = useState(mode.kind === "approve" && Boolean(mode.project));
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const set = <K extends keyof ResearchResult>(key: K, value: ResearchResult[K]) => setData((d) => ({ ...d, [key]: value }));
  const setAt = <T,>(list: T[], index: number, patch: Partial<T>) => list.map((item, i) => (i === index ? { ...item, ...patch } : item));
  const removeAt = <T,>(list: T[], index: number) => list.filter((_, i) => i !== index);

  const submit = () =>
    startTransition(async () => {
      setError(null);
      setSaved(null);
      if (mode.kind === "approve") {
        const r = await approveResearchRun(mode.runId, data, applyToProject && mode.project ? mode.project.id : null);
        if (!r.ok) {
          setError(r.error);
          return;
        }
        router.push(applyToProject && mode.project ? `/projects/${mode.project.id}` : `/authorities/${r.authorityId}`);
      } else {
        const r = await saveAuthorityProfile(mode.authorityId, data);
        if (!r.ok) setError(r.error);
        else {
          setSaved("השינויים נשמרו");
          router.refresh();
        }
      }
    });

  const d = data.department;

  return (
    <div className="flex flex-col gap-4">
      {data.warnings.length ? (
        <Notice tone="warning">
          <p className="mb-1 font-medium">מה לא נמצא או דורש בדיקה:</p>
          <ul className="list-disc ps-5">
            {data.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </Notice>
      ) : null}

      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="שם הרשות" htmlFor="authorityName">
            <Input id="authorityName" value={data.authorityName} onChange={(e) => set("authorityName", e.target.value)} />
          </Field>
          <Field label="תקציר התהליך ברשות" htmlFor="summary" className="sm:col-span-2">
            <Textarea id="summary" value={data.summary} onChange={(e) => set("summary", e.target.value)} />
          </Field>
        </div>
      </Card>

      <Section title="מחלקת ההנדסה">
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["name", "שם המחלקה"],
              ["address", "כתובת"],
              ["receptionHours", "שעות קבלת קהל"],
              ["phone", "טלפון"],
              ["email", "מייל"],
              ["website", "דף באתר"],
            ] as const
          ).map(([key, label]) => (
            <Field key={key} label={label} htmlFor={`dep-${key}`}>
              {key === "receptionHours" ? (
                <Textarea id={`dep-${key}`} value={d[key]} onChange={(e) => set("department", { ...d, [key]: e.target.value })} className="min-h-16" />
              ) : (
                <Input
                  id={`dep-${key}`}
                  dir={key === "phone" || key === "email" || key === "website" ? "ltr" : undefined}
                  value={d[key]}
                  onChange={(e) => set("department", { ...d, [key]: e.target.value })}
                />
              )}
            </Field>
          ))}
          <Field label="הערות" htmlFor="dep-notes" className="sm:col-span-2">
            <Textarea id="dep-notes" value={d.notes} onChange={(e) => set("department", { ...d, notes: e.target.value })} className="min-h-16" />
          </Field>
        </div>
      </Section>

      <Section title="משרדים רלוונטיים" count={data.offices.length} defaultOpen={data.offices.length > 0}>
        <div className="flex flex-col gap-3">
          {data.offices.map((o: Office, i) => (
            <ItemCard key={i} onRemove={() => set("offices", removeAt(data.offices, i))}>
              <div className="grid gap-3 pe-14 sm:grid-cols-2">
                <Input aria-label="שם המשרד" placeholder="שם המשרד" value={o.name} onChange={(e) => set("offices", setAt(data.offices, i, { name: e.target.value }))} />
                <Input aria-label="כתובת" placeholder="כתובת" value={o.address} onChange={(e) => set("offices", setAt(data.offices, i, { address: e.target.value }))} />
                <Input aria-label="שעות קבלה" placeholder="שעות קבלה" value={o.receptionHours} onChange={(e) => set("offices", setAt(data.offices, i, { receptionHours: e.target.value }))} />
                <Input aria-label="טלפון" placeholder="טלפון" dir="ltr" value={o.phone} onChange={(e) => set("offices", setAt(data.offices, i, { phone: e.target.value }))} />
                <Input aria-label="מייל" placeholder="מייל" dir="ltr" value={o.email} onChange={(e) => set("offices", setAt(data.offices, i, { email: e.target.value }))} />
                <Input aria-label="הערות" placeholder="הערות" value={o.notes} onChange={(e) => set("offices", setAt(data.offices, i, { notes: e.target.value }))} />
              </div>
              <Source url={o.sourceUrl} />
            </ItemCard>
          ))}
          <Button
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() =>
              set("offices", [...data.offices, { name: "", address: "", receptionHours: "", phone: "", email: "", notes: "", sourceUrl: "" }])
            }
          >
            הוספת משרד
          </Button>
        </div>
      </Section>

      <Section title="אנשי קשר ומפקחים" count={data.contacts.length}>
        <div className="flex flex-col gap-3">
          {data.contacts.map((c: Contact, i) => (
            <ItemCard key={i} onRemove={() => set("contacts", removeAt(data.contacts, i))}>
              <div className="mb-2 flex flex-wrap gap-2 pe-14">
                {c.isForm4Contact ? <Badge tone="primary">טופס 4</Badge> : null}
                {c.isBuildingInspector ? <Badge tone="info">מפקח/ת בנייה</Badge> : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input aria-label="שם" placeholder="שם" value={c.name} onChange={(e) => set("contacts", setAt(data.contacts, i, { name: e.target.value }))} />
                <Input aria-label="תפקיד" placeholder="תפקיד" value={c.role} onChange={(e) => set("contacts", setAt(data.contacts, i, { role: e.target.value }))} />
                <Input aria-label="מחלקה" placeholder="מחלקה" value={c.department} onChange={(e) => set("contacts", setAt(data.contacts, i, { department: e.target.value }))} />
                <Input aria-label="טלפון" placeholder="טלפון" dir="ltr" value={c.phone} onChange={(e) => set("contacts", setAt(data.contacts, i, { phone: e.target.value }))} />
                <Input aria-label="נייד" placeholder="נייד" dir="ltr" value={c.mobile} onChange={(e) => set("contacts", setAt(data.contacts, i, { mobile: e.target.value }))} />
                <Input aria-label="מייל" placeholder="מייל" dir="ltr" value={c.email} onChange={(e) => set("contacts", setAt(data.contacts, i, { email: e.target.value }))} />
                <Input aria-label="שעות קבלה" placeholder="שעות קבלה" value={c.receptionHours} onChange={(e) => set("contacts", setAt(data.contacts, i, { receptionHours: e.target.value }))} />
                <Input aria-label="אזור / שכונה" placeholder="אזור / שכונה" value={c.area} onChange={(e) => set("contacts", setAt(data.contacts, i, { area: e.target.value }))} />
                <Input aria-label="הערות" placeholder="הערות" value={c.notes} onChange={(e) => set("contacts", setAt(data.contacts, i, { notes: e.target.value }))} />
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={c.isForm4Contact} onChange={(e) => set("contacts", setAt(data.contacts, i, { isForm4Contact: e.target.checked }))} className="accent-[var(--color-primary)]" />
                  מטפל/ת בטופס 4
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={c.isBuildingInspector} onChange={(e) => set("contacts", setAt(data.contacts, i, { isBuildingInspector: e.target.checked }))} className="accent-[var(--color-primary)]" />
                  מפקח/ת בנייה
                </label>
              </div>
              <Source url={c.sourceUrl} />
            </ItemCard>
          ))}
          <Button variant="outline" size="sm" className="w-fit" onClick={() => set("contacts", [...data.contacts, emptyContact()])}>
            הוספת איש קשר
          </Button>
        </div>
      </Section>

      <Section title="יועצים, טפסים וצ'קליסטים" count={data.consultants.length}>
        <p className="mb-3 text-sm text-muted">
          אחרי האישור, מהרשימה הזו נוצרים היועצים של הפרויקט - כל יועץ עם הטופס שלו והצ&apos;קליסט שחייב להתבצע לפני החתימה.
        </p>
        <div className="flex flex-col gap-3">
          {data.consultants.map((c: ConsultantTemplate, i) => (
            <ItemCard key={i} onRemove={() => set("consultants", removeAt(data.consultants, i))}>
              <div className="mb-2 pe-14">
                <Badge tone={c.basis === "website" ? "success" : "neutral"}>{c.basis === "website" ? "מאתר הרשות" : "דרישה כללית - לא נמצא באתר"}</Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="תפקיד" htmlFor={`cons-role-${i}`}>
                  <Input id={`cons-role-${i}`} value={c.role} onChange={(e) => set("consultants", setAt(data.consultants, i, { role: e.target.value }))} />
                </Field>
                <Field label="הטופס לחתימה" htmlFor={`cons-form-${i}`}>
                  <Input id={`cons-form-${i}`} value={c.formTitle} onChange={(e) => set("consultants", setAt(data.consultants, i, { formTitle: e.target.value }))} />
                </Field>
                <Field label="קישור לטופס" htmlFor={`cons-url-${i}`} className="sm:col-span-2">
                  <Input id={`cons-url-${i}`} dir="ltr" value={c.formUrl} onChange={(e) => set("consultants", setAt(data.consultants, i, { formUrl: e.target.value }))} />
                </Field>
                <Field label="צ'קליסט (סעיף בכל שורה)" htmlFor={`cons-check-${i}`} className="sm:col-span-2">
                  <Textarea
                    id={`cons-check-${i}`}
                    value={c.checklist.join("\n")}
                    onChange={(e) => set("consultants", setAt(data.consultants, i, { checklist: e.target.value.split("\n") }))}
                    onBlur={(e) =>
                      set("consultants", setAt(data.consultants, i, { checklist: e.target.value.split("\n").map((l) => l.trim()).filter(Boolean) }))
                    }
                    className="min-h-28"
                  />
                </Field>
                {c.notes ? <p className="text-sm text-muted sm:col-span-2">{c.notes}</p> : null}
              </div>
              <Source url={c.sourceUrl} />
            </ItemCard>
          ))}
          <Button
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() =>
              set("consultants", [
                ...data.consultants,
                { role: "", formTitle: "", formUrl: "", checklist: [], basis: "general", notes: "", sourceUrl: "" },
              ])
            }
          >
            הוספת יועץ
          </Button>
        </div>
      </Section>

      <Section title="טפסים שנמצאו באתר" count={data.forms.length} defaultOpen={false}>
        <div className="flex flex-col gap-3">
          {data.forms.map((f: FormRef, i) => (
            <ItemCard key={i} onRemove={() => set("forms", removeAt(data.forms, i))}>
              <div className="grid gap-3 pe-14 sm:grid-cols-2">
                <Input aria-label="שם הטופס" value={f.title} onChange={(e) => set("forms", setAt(data.forms, i, { title: e.target.value }))} />
                <Input aria-label="יועץ" placeholder="יועץ" value={f.consultantRole} onChange={(e) => set("forms", setAt(data.forms, i, { consultantRole: e.target.value }))} />
                <Input aria-label="קישור" dir="ltr" value={f.url} onChange={(e) => set("forms", setAt(data.forms, i, { url: e.target.value }))} className="sm:col-span-2" />
                {f.description ? <p className="text-sm text-muted sm:col-span-2">{f.description}</p> : null}
              </div>
            </ItemCard>
          ))}
        </div>
      </Section>

      <Section title="דרישות כלליות" count={data.generalRequirements.length} defaultOpen={data.generalRequirements.length > 0}>
        <div className="flex flex-col gap-2">
          {data.generalRequirements.map((r, i) => (
            <div key={i} className="flex items-start gap-2">
              <Input
                aria-label="דרישה"
                value={r.text}
                onChange={(e) => set("generalRequirements", setAt(data.generalRequirements, i, { text: e.target.value }))}
              />
              <Button size="sm" variant="ghost" onClick={() => set("generalRequirements", removeAt(data.generalRequirements, i))}>
                הסרה
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() => set("generalRequirements", [...data.generalRequirements, { text: "", sourceUrl: "" }])}
          >
            הוספת דרישה
          </Button>
        </div>
      </Section>

      {data.sources.length ? (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">דפים שנבדקו ({data.sources.length})</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {data.sources.map((s) => (
              <li key={s}>
                <a href={s} target="_blank" rel="noopener noreferrer" className="ltr block truncate text-primary hover:underline">
                  {s}
                </a>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <div className={cn("sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur")}>
        {mode.kind === "approve" && mode.project ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={applyToProject} onChange={(e) => setApplyToProject(e.target.checked)} className="h-4 w-4 accent-[var(--color-primary)]" />
            ליצור את רשימת היועצים בפרויקט {mode.project.name}
          </label>
        ) : null}
        <Button onClick={submit} disabled={pending} size="lg">
          {pending ? "שומר..." : mode.kind === "approve" ? "אישור ושמירה" : "שמירת השינויים"}
        </Button>
        {error ? <span className="text-sm text-danger">{error}</span> : null}
        {saved ? <span className="text-sm text-success">{saved}</span> : null}
      </div>
    </div>
  );
}
