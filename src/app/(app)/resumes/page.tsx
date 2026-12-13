import type { Metadata } from "next";
import { Types } from "mongoose";
import { FileText } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { EmptyState } from "@/components/shared/empty-state";
import { ResumeList } from "@/components/features/resumes/resume-list";
import { UploadResume } from "@/components/features/resumes/upload-resume";
import { RESUME_LIMIT } from "@/lib/constants";
import { requirePagePermission } from "@/server/lib/auth";
import { analysisService } from "@/server/services/analysis-service";
import { resumeLimitMessage, resumeService } from "@/server/services/resume-service";

export const metadata: Metadata = { title: "My Resumes" };

export default async function ResumesPage() {
  const { user } = await requirePagePermission("resumes:manage");
  const resumes = await resumeService.list(user._id);
  const scores = await analysisService.latestScores(
    user._id,
    resumes.map((r) => new Types.ObjectId(r.id)),
  );
  const plan = user.plan === "pro" ? "pro" : "free";
  const limit = RESUME_LIMIT[plan];
  const full = resumes.length >= limit;

  return (
    <>
      <PageTopbar
        title="My Resumes"
        subtitle={`${resumes.length} of ${limit} resumes stored`}
      />
      <Panel className="space-y-5">
        <UploadResume
          disabled={full}
          reason={resumeLimitMessage(plan)}
          upgradeHref={plan === "free" ? "/upgrade" : undefined}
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
