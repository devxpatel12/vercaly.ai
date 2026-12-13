import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { JobForm } from "@/components/features/jobs/job-form";
import { jobIdParamSchema } from "@/lib/validations/job";
import { requirePagePermission } from "@/server/lib/auth";
import { AppError } from "@/server/lib/errors";
import { jobService } from "@/server/services/job-service";

export const metadata: Metadata = { title: "Edit job" };

export default async function EditJobPage({ params }: PageProps<"/jobs/[id]/edit">) {
  const parsed = jobIdParamSchema.safeParse(await params);
  if (!parsed.success) notFound();
  const { user } = await requirePagePermission("jobs:post");

  let job;
  try {
    job = await jobService.get(user._id, parsed.data.id);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  }
  if (!job.isOwner) notFound(); // same response as a missing job: don't reveal it exists

  return (
    <>
      <PageTopbar title="Edit job" subtitle={`${job.title} · ${job.company}`} />
      <Panel>
        <JobForm job={job} />
      </Panel>
    </>
  );
}
