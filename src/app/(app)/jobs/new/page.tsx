import type { Metadata } from "next";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { JobForm } from "@/components/features/jobs/job-form";

export const metadata: Metadata = { title: "Post a job" };

export default function NewJobPage() {
  return (
    <>
      <PageTopbar
        title="Post a job"
        subtitle="Visible to every Vercaly user until you close it."
      />
      <Panel>
        <JobForm />
      </Panel>
    </>
  );
}
