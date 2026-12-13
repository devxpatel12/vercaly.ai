"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DeleteResumeDialog } from "./delete-resume-dialog";

type Props = { id: string; title: string; isPrimary: boolean };

export function ResumeDetailActions({ id, title, isPrimary }: Props) {
  const router = useRouter();
  const [name, setName] = useState(title);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function patch(body: object, success: string) {
    const res = await fetch(`/api/v1/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast.error(json?.error?.message ?? "Something went wrong.");
      return false;
    }
    toast.success(success);
    router.refresh();
    return true;
  }

  async function saveTitle(e: React.FormEvent) {
    e.preventDefault();
    const next = name.trim();
    if (!next || next === title) return;
    setSaving(true);
    await patch({ title: next }, "Title updated");
    setSaving(false);
  }

  return (
    <div className="space-y-4">
      <form onSubmit={saveTitle} className="flex max-w-xl items-end gap-3">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="resume-title">Title</Label>
          <Input
            id="resume-title"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={saving || !name.trim() || name.trim() === title}>
          {saving ? "Saving…" : "Rename"}
        </Button>
      </form>

      <div className="flex flex-wrap gap-3">
        <a
          href={`/api/v1/resumes/${id}/file`}
          className={buttonVariants({ variant: "outline" })}
        >
          <Download aria-hidden /> Download original
        </a>
        {!isPrimary && (
          <Button
            variant="outline"
            onClick={() => patch({ isPrimary: true }, "Primary resume updated")}
          >
            <Star aria-hidden /> Set as primary
          </Button>
        )}
        <Button
          variant="outline"
          className="text-destructive"
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 aria-hidden /> Delete
        </Button>
      </div>

      <DeleteResumeDialog
        resume={confirmDelete ? { id, title } : null}
        onClose={() => setConfirmDelete(false)}
        onDeleted={() => router.push("/resumes")}
      />
    </div>
  );
}
