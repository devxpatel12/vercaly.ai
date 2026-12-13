"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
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
import type { UserDto } from "@/server/services/user-service";

// Form state uses strings for list fields; they are split before sending.
const formSchema = z.object({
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
  user: Pick<UserDto, "name" | "profile">;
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
      name: user.name,
      headline: user.profile.headline,
      location: user.profile.location,
      experienceLevel: user.profile.experienceLevel as ExperienceLevel,
      targetRoles: joinList(user.profile.targetRoles),
      skills: joinList(user.profile.skills),
      desiredJobTypes: user.profile.desiredJobTypes as JobType[],
    },
  });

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
        hint="e.g. CS student seeking a backend internship"
      >
        <Input id="headline" {...register("headline")} />
      </Field>

      <Field label="Location" id="location" error={errors.location?.message}>
        <Input id="location" autoComplete="address-level2" {...register("location")} />
      </Field>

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
                <label key={type} className="flex items-center gap-2 text-sm capitalize">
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
