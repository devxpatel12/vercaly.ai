"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Download,
  Eye,
  FileText,
  MoreHorizontal,
  ScanSearch,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatBytes, formatDate } from "@/lib/format";
import type { ResumeSummaryDto } from "@/lib/types/resume";
import { DeleteResumeDialog } from "./delete-resume-dialog";

export function ResumeList({
  resumes,
  scores = {},
}: {
  resumes: ResumeSummaryDto[];
  /** latest completed analysis score by resume id */
  scores?: Record<string, number>;
}) {
  const router = useRouter();
  const [target, setTarget] = useState<ResumeSummaryDto | null>(null);

  async function makePrimary(id: string) {
    const res = await fetch(`/api/v1/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPrimary: true }),
    });
    if (res.ok) {
      toast.success("Primary resume updated");
      router.refresh();
    } else {
      toast.error("Could not update the primary resume.");
    }
  }

  return (
    <>
      <ul className="divide-y overflow-hidden rounded-2xl border">
        {resumes.map((r) => (
          <li
            key={r.id}
            className="flex items-center gap-4 bg-card px-5 py-4 hover:bg-accent/50"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-primary">
              <FileText className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/resumes/${r.id}`}
                  className="truncate font-medium hover:underline"
                >
                  {r.title}
                </Link>
                {scores[r.id] !== undefined && (
                  <Link
                    href={`/analysis/${r.id}`}
                    className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-primary hover:underline"
                  >
                    Score {scores[r.id]}
                  </Link>
                )}
                {r.isPrimary && (
                  <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
                    Primary
                  </span>
                )}
              </div>
              <p className="truncate text-sm text-muted-foreground">
                {r.originalName} · {formatBytes(r.sizeBytes)} · {r.wordCount} words ·
                Uploaded {formatDate(r.createdAt)}
              </p>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Actions for ${r.title}`}
                className="flex size-9 items-center justify-center rounded-lg border bg-card shadow-xs hover:bg-accent"
              >
                <MoreHorizontal className="size-4" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem render={<Link href={`/analysis/${r.id}`} />}>
                  <ScanSearch aria-hidden /> AI analysis
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href={`/resumes/${r.id}`} />}>
                  <Eye aria-hidden /> View text
                </DropdownMenuItem>
                <DropdownMenuItem render={<a href={`/api/v1/resumes/${r.id}/file`} />}>
                  <Download aria-hidden /> Download
                </DropdownMenuItem>
                {!r.isPrimary && (
                  <DropdownMenuItem onClick={() => makePrimary(r.id)}>
                    <Star aria-hidden /> Set as primary
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem variant="destructive" onClick={() => setTarget(r)}>
                  <Trash2 aria-hidden /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>
      <DeleteResumeDialog
        resume={target}
        onClose={() => setTarget(null)}
        onDeleted={() => router.refresh()}
      />
    </>
  );
}
