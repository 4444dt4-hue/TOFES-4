import type { Metadata } from "next";
import { NewProjectForm } from "@/components/project-form";
import { PageHeader } from "@/components/ui";
import { isClaudeConfigured } from "@/lib/config";
import { listAuthorities } from "@/lib/data";

export const metadata: Metadata = { title: "פרויקט חדש" };

export default async function NewProjectPage() {
  const authorities = await listAuthorities();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={{ href: "/", label: "לוח בקרה" }} title="פרויקט חדש" />
      <NewProjectForm
        claudeConfigured={isClaudeConfigured()}
        authorities={authorities.map((a) => ({
          id: a.id,
          name: a.name,
          websiteUrl: a.websiteUrl,
          consultantsCount: a.profile.consultants.length,
        }))}
      />
    </div>
  );
}
