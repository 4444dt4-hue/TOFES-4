import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditProjectForm } from "@/components/project-form";
import { PageHeader } from "@/components/ui";
import { getProject, listAuthorities } from "@/lib/data";

export const metadata: Metadata = { title: "עריכת פרויקט" };

export default async function EditProjectPage({ params }: PageProps<"/projects/[id]/edit">) {
  const { id } = await params;
  const [project, authorities] = await Promise.all([getProject(id), listAuthorities()]);
  if (!project) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={{ href: `/projects/${id}`, label: project.name }} title="עריכת פרטי הפרויקט" />
      <EditProjectForm
        projectId={id}
        authorities={authorities.map((a) => ({ id: a.id, name: a.name, websiteUrl: a.websiteUrl, consultantsCount: a.profile.consultants.length }))}
        values={{
          name: project.name,
          address: project.address,
          city: project.city,
          permitNumber: project.permitNumber,
          requestNumber: project.requestNumber,
          targetDate: project.targetDate ?? "",
          notes: project.notes,
          authorityId: project.authorityId ?? "",
        }}
      />
    </div>
  );
}
