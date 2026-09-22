import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { getSettings } from "@/lib/data";
import { formLabel, projectLabel } from "@/lib/messages";
import { consultantForUpload } from "@/lib/public-upload";
import { buttonClass } from "@/components/ui";
import { PublicUpload } from "./public-upload";

export const metadata: Metadata = { title: "העלאת טופס חתום", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function UploadPage({ params }: PageProps<"/u/[token]">) {
  const { token } = await params;
  const row = await consultantForUpload(token);
  if (!row) notFound();
  const { consultant: c, project } = row;
  const settings = await getSettings();
  const hasForm = Boolean(c.formFileKey || c.formUrl);

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-4 py-8">
      <header className="flex items-center gap-3">
        <Logo size={40} />
        <div>
          <p className="font-bold">{settings.senderName}</p>
          <p className="text-sm text-muted">טופס לחתימה לצורך קבלת טופס 4</p>
        </div>
      </header>

      <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <h1 className="text-xl font-bold">שלום{c.name ? ` ${c.name}` : ""},</h1>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted">פרויקט</dt>
          <dd className="font-medium">{projectLabel(project.name, project.address)}</dd>
          <dt className="text-muted">תפקיד</dt>
          <dd className="font-medium">{c.role}</dd>
          <dt className="text-muted">טופס</dt>
          <dd className="font-medium">{formLabel(c.formTitle, c.role)}</dd>
        </dl>

        <ol className="mt-6 flex flex-col gap-5">
          <li>
            <p className="mb-2 font-bold">1. הורדת הטופס</p>
            {hasForm ? (
              <a href={`/api/public/${token}/form`} target="_blank" rel="noopener" className={buttonClass("outline", "md")}>
                הורדת הטופס לחתימה
              </a>
            ) : (
              <p className="text-sm text-muted">לא צורף טופס. יש לחתום על {formLabel(c.formTitle, c.role)} כמקובל.</p>
            )}
          </li>
          <li>
            <p className="mb-2 font-bold">2. העלאת הטופס החתום</p>
            <PublicUpload token={token} />
          </li>
        </ol>
      </section>

      <p className="text-center text-xs text-muted">
        אפשר גם להחזיר את הטופס החתום בתשובה להודעה שקיבלתם בוואטסאפ או במייל.
      </p>
    </main>
  );
}
