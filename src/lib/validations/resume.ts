import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const resumeIdParamSchema = z.object({ id: objectIdSchema });

/** PATCH /api/v1/resumes/:id */
export const updateResumeSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    isPrimary: z.literal(true),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const uploadTitleSchema = z.string().trim().min(1).max(100).optional();
