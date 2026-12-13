import type { Metadata } from "next";
import { Types } from "mongoose";
import { FileText } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { EmptyState } from "@/components/shared/empty-state";
import { ResumeList } from "@/components/features/resumes/resume-list";
import { UploadResume } from "@/components/features/resumes/upload-resume";
import { MAX_RESUMES_PER_USER } from "@/lib/constants";
import { requirePagePermission } from "@/server/lib/auth";
import { analysisService } from "@/server/services/analysis-service";
import { resumeService } from "@/server/services/resume-service";

export const metadata: Metadata = { title: "My Resumes" };

export default async function ResumesPage() {
  const { user } = await requirePagePermission("resumes:manage");
  const resumes = await resumeService.list(user._id);
  const scores = await analysisService.latestScores(
    user._id,
    resumes.map((r) => new Types.ObjectId(r.id)),
  );
  const full = resumes.length >= MAX_RESUMES_PER_USER;

  return (
    <>
      <PageTopbar
        title="My Resumes"
        subtitle={`${resumes.length} of ${MAX_RESUMES_PER_USER} resumes stored`}
      />
      <Panel className="space-y-5">
        <UploadResume
          disabled={full}
          reason={`You've reached the limit of ${MAX_RESUMES_PER_USER} resumes. Delete one to upload another.`}
        />
        {resumes.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No resumes yet"
            description="Upload a PDF or DOCX resume to extract its text. AI analysis and scoring come next."
          />
        ) : (
          <ResumeList resumes={resumes} scores={scores} />
        )}
      </Panel>
    </>
  );
}
