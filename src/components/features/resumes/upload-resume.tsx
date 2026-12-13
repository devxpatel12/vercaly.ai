"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Loader2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MAX_RESUME_BYTES } from "@/lib/constants";
import { cn } from "@/lib/utils";

const MAX_MB = MAX_RESUME_BYTES / 1024 / 1024;

export function UploadResume({
  disabled,
  reason,
  upgradeHref,
}: {
  disabled?: boolean;
  reason?: string;
  /** Shown next to the reason when the plan's resume limit is reached. */
  upgradeHref?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function upload(file: File) {
    if (!/\.(pdf|docx)$/i.test(file.name)) {
      toast.error("Only PDF and DOCX files are supported.");
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      toast.error(`File is too large. Maximum size is ${MAX_MB} MB.`);
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/v1/resumes", { method: "POST", body });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error?.message ?? "Upload failed. Please try again.");
      }
      toast.success("Resume uploaded");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Upload failed. Please try again.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const blocked = disabled || uploading;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!blocked) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file && !blocked) void upload(file);
      }}
      className={cn(
        "flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed bg-accent/40 px-6 py-10 text-center transition-colors",
        dragging && "border-primary bg-brand-soft",
        blocked && "opacity-70",
      )}
    >
      {uploading ? (
        <Loader2 className="size-8 animate-spin text-primary" aria-hidden />
      ) : (
        <UploadCloud className="size-8 text-primary" aria-hidden />
      )}
      <div>
        <p className="font-medium">
          {uploading ? "Reading your resume…" : "Drag & drop your resume here"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {disabled && reason ? reason : `PDF or DOCX, up to ${MAX_MB} MB`}
        </p>
        {disabled && upgradeHref && (
          <Link
            href={upgradeHref}
            className="mt-2 inline-block text-sm font-medium text-primary hover:underline"
          >
            Upgrade to Pro →
          </Link>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="sr-only"
        aria-label="Choose resume file"
        disabled={blocked}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <Button type="button" disabled={blocked} onClick={() => inputRef.current?.click()}>
        Choose file
      </Button>
    </div>
  );
}
