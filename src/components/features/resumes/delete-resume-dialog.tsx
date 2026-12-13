"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Props = {
  resume: { id: string; title: string } | null;
  onClose: () => void;
  onDeleted: () => void;
};

export function DeleteResumeDialog({ resume, onClose, onDeleted }: Props) {
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (!resume) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/resumes/${resume.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Resume deleted");
      onClose();
      onDeleted();
    } catch {
      toast.error("Could not delete the resume. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog open={!!resume} onOpenChange={(open) => !open && !busy && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this resume?</AlertDialogTitle>
          <AlertDialogDescription>
            “{resume?.title}” and its stored file will be permanently deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={busy} onClick={confirm}>
            {busy ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
