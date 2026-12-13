import { z } from "zod";
import { EXPERIENCE_LEVELS, JOB_TYPES } from "@/lib/constants";
import { ROLES } from "@/lib/permissions";

const tag = z.string().trim().min(1).max(60);

/** Body of PATCH /api/v1/me. All fields optional; only provided fields change. */
export const updateMeSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    role: z.enum(ROLES),
    headline: z.string().trim().max(120),
    location: z.string().trim().max(100),
    targetRoles: z.array(tag).max(10),
    experienceLevel: z.enum(EXPERIENCE_LEVELS),
    desiredJobTypes: z.array(z.enum(JOB_TYPES)).max(JOB_TYPES.length),
    skills: z.array(tag).max(50),
    completeOnboarding: z.literal(true),
  })
  .partial()
  .strict();

export type UpdateMeInput = z.infer<typeof updateMeSchema>;
