"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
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
import { Button, buttonVariants } from "@/components/ui/button";

export function JobOwnerActions({
  id,
  status,
}: {
  id: string;
  status: "active" | "closed";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  async function toggleStatus() {
    setBusy(true);
    const next = status === "active" ? "closed" : "active";
    const res = await fetch(`/api/v1/jobs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    setBusy(false);
    if (res.ok) {
      toast.success(next === "closed" ? "Posting closed" : "Posting reopened");
      router.refresh();
    } else {
      const json = await res.json().catch(() => null);
      toast.error(json?.error?.message ?? "Could not update the posting.");
    }
  }

  async function remove() {
    setBusy(true);
    const res = await fetch(`/api/v1/jobs/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Posting deleted");
      router.push("/jobs?mine=1");
      router.refresh();
    } else {
      setBusy(false);
      toast.error("Could not delete the posting.");
    }
  }

  return (
    <div className="flex flex-wrap gap-3">
      <Link href={`/jobs/${id}/edit`} className={buttonVariants({ variant: "outline" })}>
        <Pencil aria-hidden /> Edit
      </Link>
      <Button variant="outline" onClick={toggleStatus} disabled={busy}>
        {status === "active" ? "Close posting" : "Reopen posting"}
      </Button>
      <Button
        variant="outline"
        className="text-destructive"
        onClick={() => setConfirm(true)}
        disabled={busy}
      >
        <Trash2 aria-hidden /> Delete
      </Button>
      <AlertDialog open={confirm} onOpenChange={(o) => !busy && setConfirm(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this posting?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be permanently removed. To hide it temporarily, close it instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={busy} onClick={remove}>
              {busy ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
