"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  CURRENCIES,
  JOB_TYPES,
  JOB_TYPE_LABELS,
  WORK_MODES,
  WORK_MODE_LABELS,
} from "@/lib/constants";
import { joinList, splitList } from "@/lib/list";
import type { JobDto } from "@/lib/types/job";

const http = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
};

// Strings in the form; converted to the API shape on submit (server re-validates everything).
const formSchema = z
  .object({
    title: z.string().trim().min(2, "Title is required").max(120),
    company: z.string().trim().min(2, "Company is required").max(120),
    location: z.string().trim().min(2, "Location is required").max(120),
    workMode: z.enum(WORK_MODES),
    type: z.enum(JOB_TYPES),
    description: z
      .string()
      .trim()
      .min(30, "Describe the role in at least 30 characters")
      .max(8000),
    requirements: z.string().max(6000),
    skills: z.string().refine((v) => splitList(v).length <= 40, "Max 40 skills"),
    salaryMin: z.string().regex(/^\d*$/, "Numbers only"),
    salaryMax: z.string().regex(/^\d*$/, "Numbers only"),
    currency: z.enum(CURRENCIES),
    applyUrl: z
      .string()
      .trim()
      .refine((v) => v === "" || http(v), "Must be a valid http(s) URL"),
  })
  .superRefine((v, ctx) => {
    const hasMin = v.salaryMin !== "";
    const hasMax = v.salaryMax !== "";
    if (hasMin !== hasMax) {
      ctx.addIssue({
        code: "custom",
        path: [hasMin ? "salaryMax" : "salaryMin"],
        message: "Enter both minimum and maximum, or leave both empty",
      });
    } else if (hasMin && Number(v.salaryMin) > Number(v.salaryMax)) {
      ctx.addIssue({
        code: "custom",
        path: ["salaryMin"],
        message: "Minimum cannot exceed maximum",
      });
    }
  });
type FormValues = z.infer<typeof formSchema>;

export function JobForm({ job }: { job?: JobDto }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: job?.title ?? "",
      company: job?.company ?? "",
      location: job?.location ?? "",
      workMode: job?.workMode ?? "onsite",
      type: job?.type ?? "full-time",
      description: job?.description ?? "",
      requirements: (job?.requirements ?? []).join("\n"),
      skills: joinList(job?.skills),
      salaryMin: job?.salary ? String(job.salary.min) : "",
      salaryMax: job?.salary ? String(job.salary.max) : "",
      currency: (job?.salary?.currency as FormValues["currency"]) ?? "USD",
      applyUrl: job?.applyUrl ?? "",
    },
  });

  async function onSubmit(v: FormValues) {
    setServerError(null);
    const body = {
      title: v.title,
      company: v.company,
      location: v.location,
      workMode: v.workMode,
      type: v.type,
      description: v.description,
      requirements: v.requirements
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
      skills: splitList(v.skills),
      salary: v.salaryMin
        ? { min: Number(v.salaryMin), max: Number(v.salaryMax), currency: v.currency }
        : null,
      applyUrl: v.applyUrl || null,
    };
    try {
      const res = await fetch(job ? `/api/v1/jobs/${job.id}` : "/api/v1/jobs", {
        method: job ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const detail = json?.error?.details?.[0];
        throw new Error(
          detail
            ? `${detail.path}: ${detail.message}`
            : (json?.error?.message ?? "Could not save the job"),
        );
      }
      toast.success(job ? "Job updated" : "Job posted");
      router.push(`/jobs/${json.data.id}`);
      router.refresh();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Could not save the job");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl space-y-5" noValidate>
      {serverError && <ErrorState title="Save failed" message={serverError} />}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Job title" id="title" error={errors.title?.message}>
          <Input id="title" aria-invalid={!!errors.title} {...register("title")} />
        </Field>
        <Field label="Company" id="company" error={errors.company?.message}>
          <Input id="company" aria-invalid={!!errors.company} {...register("company")} />
        </Field>
      </div>

      <Field
        label="Location"
        id="location"
        error={errors.location?.message}
        hint="City and country, or “Remote”"
      >
        <Input id="location" aria-invalid={!!errors.location} {...register("location")} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Work mode" id="workMode">
          <Controller
            control={control}
            name="workMode"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(v) => v && field.onChange(v)}
                items={WORK_MODES.map((m) => ({ value: m, label: WORK_MODE_LABELS[m] }))}
              >
                <SelectTrigger id="workMode" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WORK_MODES.map((m) => (
                    <SelectItem key={m} value={m}>
                      {WORK_MODE_LABELS[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
        <Field label="Job type" id="type">
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(v) => v && field.onChange(v)}
                items={JOB_TYPES.map((t) => ({ value: t, label: JOB_TYPE_LABELS[t] }))}
              >
                <SelectTrigger id="type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JOB_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {JOB_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      </div>

      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-medium">
          Salary range (optional, per year)
        </legend>
        <Field label="Minimum" id="salaryMin" error={errors.salaryMin?.message}>
          <Input
            id="salaryMin"
            inputMode="numeric"
            placeholder="60000"
            {...register("salaryMin")}
          />
        </Field>
        <Field label="Maximum" id="salaryMax" error={errors.salaryMax?.message}>
          <Input
            id="salaryMax"
            inputMode="numeric"
            placeholder="85000"
            {...register("salaryMax")}
          />
        </Field>
        <Field label="Currency" id="currency">
          <Controller
            control={control}
            name="currency"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(v) => v && field.onChange(v)}
                items={CURRENCIES.map((c) => ({ value: c, label: c }))}
              >
                <SelectTrigger id="currency" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      </fieldset>

      <Field
        label="Description"
        id="description"
        error={errors.description?.message}
        hint="Plain text. What will the person do, and what's the team like?"
      >
        <Textarea
          id="description"
          rows={8}
          aria-invalid={!!errors.description}
          {...register("description")}
        />
      </Field>

      <Field
        label="Requirements"
        id="requirements"
        error={errors.requirements?.message}
        hint="One per line"
      >
        <Textarea id="requirements" rows={4} {...register("requirements")} />
      </Field>

      <Field
        label="Skills"
        id="skills"
        error={errors.skills?.message}
        hint="Comma-separated, e.g. React, TypeScript, SQL. Used for matching."
      >
        <Input id="skills" {...register("skills")} />
      </Field>

      <Field
        label="Application link"
        id="applyUrl"
        error={errors.applyUrl?.message}
        hint="Optional. Must start with https://"
      >
        <Input
          id="applyUrl"
          type="url"
          inputMode="url"
          placeholder="https://careers.example.com/job/123"
          {...register("applyUrl")}
        />
      </Field>

      <div className="flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : job ? "Save changes" : "Post job"}
        </Button>
        <Link
          href={job ? `/jobs/${job.id}` : "/jobs"}
          className={buttonVariants({ variant: "outline" })}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}

function Field({
  label,
  id,
  hint,
  error,
  children,
}: {
  label: string;
  id: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
