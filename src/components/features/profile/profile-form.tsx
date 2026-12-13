"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ErrorState } from "@/components/shared/error-state";
import {
  EXPERIENCE_LABELS,
  EXPERIENCE_LEVELS,
  JOB_TYPES,
  type ExperienceLevel,
  type JobType,
} from "@/lib/constants";
import { joinList, splitList } from "@/lib/list";
import { ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { UserDto } from "@/server/services/user-service";

// Form state uses strings for list fields; they are split before sending.
const formSchema = z.object({
  role: z.enum(ROLES),
  name: z.string().trim().min(1, "Name is required").max(100),
  headline: z.string().trim().max(120, "Max 120 characters"),
  location: z.string().trim().max(100),
  experienceLevel: z.enum(EXPERIENCE_LEVELS),
  targetRoles: z.string().refine((v) => splitList(v).length <= 10, "Max 10 roles"),
  skills: z.string().refine((v) => splitList(v).length <= 50, "Max 50 skills"),
  desiredJobTypes: z.array(z.enum(JOB_TYPES)),
});
type FormValues = z.infer<typeof formSchema>;

type Props = {
  user: Pick<UserDto, "name" | "profile" | "role">;
  /** Onboarding marks the profile complete and continues to the dashboard. */
  mode: "onboarding" | "settings";
};

export function ProfileForm({ user, mode }: Props) {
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
      role: user.role,
      name: user.name,
      headline: user.profile.headline,
      location: user.profile.location,
      experienceLevel: user.profile.experienceLevel as ExperienceLevel,
      targetRoles: joinList(user.profile.targetRoles),
      skills: joinList(user.profile.skills),
      desiredJobTypes: user.profile.desiredJobTypes as JobType[],
    },
  });

  const role = useWatch({ control, name: "role" });

  async function onSubmit(values: FormValues) {
    setServerError(null);
    try {
      const res = await fetch("/api/v1/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          targetRoles: splitList(values.targetRoles),
          skills: splitList(values.skills),
          ...(mode === "onboarding" ? { completeOnboarding: true } : {}),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error?.message ?? "Could not save your profile");
      }
      toast.success(mode === "onboarding" ? "Welcome to Vercaly.ai!" : "Profile saved");
      if (mode === "onboarding") router.push("/dashboard");
      else router.refresh();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Could not save your profile");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-xl space-y-5" noValidate>
      {serverError && <ErrorState title="Save failed" message={serverError} />}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">I am a…</legend>
        <Controller
          control={control}
          name="role"
          render={({ field }) => (
            <div className="grid gap-3 sm:grid-cols-2">
              {ROLES.map((r) => (
                <label
                  key={r}
                  className={cn(
                    "flex cursor-pointer flex-col gap-1 rounded-xl border bg-card p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                    field.value === r
                      ? "border-primary bg-brand-soft/50"
                      : "hover:border-primary/40",
                  )}
                >
                  <span className="flex items-center gap-2 font-medium">
                    <input
                      type="radio"
                      name={field.name}
                      value={r}
                      checked={field.value === r}
                      onChange={() => field.onChange(r)}
                      className="size-4 accent-primary"
                    />
                    {ROLE_LABELS[r]}
                  </span>
                  <span className="pl-6 text-sm text-muted-foreground">
                    {ROLE_DESCRIPTIONS[r]}
                  </span>
                </label>
              ))}
            </div>
          )}
        />
        {mode === "settings" && (
          <p className="text-xs text-muted-foreground">
            Changing this changes the menu and tools you see. Your data is kept.
          </p>
        )}
      </fieldset>

      <Field label="Full name" id="name" error={errors.name?.message}>
        <Input
          id="name"
          autoComplete="name"
          aria-invalid={!!errors.name}
          {...register("name")}
        />
      </Field>

      <Field
        label="Headline"
        id="headline"
        error={errors.headline?.message}
        hint={
          role === "recruiter"
            ? "e.g. Talent Acquisition at Acme"
            : "e.g. CS student seeking a backend internship"
        }
      >
        <Input id="headline" {...register("headline")} />
      </Field>

      <Field label="Location" id="location" error={errors.location?.message}>
        <Input id="location" autoComplete="address-level2" {...register("location")} />
      </Field>

      {role === "job_seeker" && (
        <>
          <Field label="Experience level" id="experienceLevel">
            <Controller
              control={control}
              name="experienceLevel"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(v) => v && field.onChange(v)}
                  items={EXPERIENCE_LEVELS.map((v) => ({
                    value: v,
                    label: EXPERIENCE_LABELS[v],
                  }))}
                >
                  <SelectTrigger id="experienceLevel" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPERIENCE_LEVELS.map((v) => (
                      <SelectItem key={v} value={v}>
                        {EXPERIENCE_LABELS[v]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>

          <Field
            label="Target roles"
            id="targetRoles"
            error={errors.targetRoles?.message}
            hint="Comma-separated, e.g. Frontend Developer, Data Analyst"
          >
            <Input id="targetRoles" {...register("targetRoles")} />
          </Field>

          <Field
            label="Skills"
            id="skills"
            error={errors.skills?.message}
            hint="Comma-separated, e.g. TypeScript, React, SQL"
          >
            <Input id="skills" {...register("skills")} />
          </Field>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Job types you want</legend>
            <Controller
              control={control}
              name="desiredJobTypes"
              render={({ field }) => (
                <div className="flex flex-wrap gap-4">
                  {JOB_TYPES.map((type) => (
                    <label
                      key={type}
                      className="flex items-center gap-2 text-sm capitalize"
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={field.value.includes(type)}
                        onChange={(e) =>
                          field.onChange(
                            e.target.checked
                              ? [...field.value, type]
                              : field.value.filter((t) => t !== type),
                          )
                        }
                      />
                      {type.replace("-", " ")}
                    </label>
                  ))}
                </div>
              )}
            />
          </fieldset>
        </>
      )}

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : mode === "onboarding" ? "Continue" : "Save changes"}
      </Button>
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
