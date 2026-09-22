import type { Metadata } from "next";
import Link from "next/link";
import { NewAuthorityForm } from "@/components/authority-form";
import { Card, CardTitle, EmptyState, PageHeader } from "@/components/ui";
import { isClaudeConfigured } from "@/lib/config";
import { listAuthorities } from "@/lib/data";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "רשויות" };

export default async function AuthoritiesPage() {
  const authorities = await listAuthorities();
  return (
    <>
      <PageHeader title="רשויות" subtitle="מחלקות הנדסה, אנשי קשר, מפקחים והטפסים של כל רשות" />
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <div>
          {authorities.length === 0 ? (
            <EmptyState title="עדיין אין רשויות">הוסיפו רשות לפי כתובת האתר שלה, ו-Claude יאסוף ממנו את המידע.</EmptyState>
          ) : (
            <ul className="grid gap-3">
              {authorities.map((a) => (
                <li key={a.id}>
                  <Link href={`/authorities/${a.id}`} className="block rounded-2xl border border-line bg-surface p-4 shadow-sm transition-shadow hover:shadow-md">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">{a.name}</span>
                      <span className="text-xs text-muted">
                        {a.lastResearchAt ? `נסרק ${formatDate(a.lastResearchAt)}` : "עוד לא נסרק"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {a.profile.contacts.length} אנשי קשר · {a.profile.consultants.length} יועצים ברשימה · {a.projectCount} פרויקטים
                    </p>
                    {a.websiteUrl ? <p className="ltr mt-1 truncate text-xs text-primary">{a.websiteUrl}</p> : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Card>
          <CardTitle>רשות חדשה</CardTitle>
          <NewAuthorityForm claudeConfigured={isClaudeConfigured()} />
        </Card>
      </div>
    </>
  );
}
