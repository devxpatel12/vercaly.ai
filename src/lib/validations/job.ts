import { z } from "zod";
import { CURRENCIES, JOBS_PAGE_SIZE, JOB_TYPES, WORK_MODES } from "@/lib/constants";
import { normalizeSkills } from "@/lib/skills";
import { objectIdSchema } from "./resume";

/** Only http(s) links: blocks javascript:/data: URLs from ever reaching an href. */
const httpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  }, "Must be a valid http(s) URL");

const listOf = (maxItems: number, maxLen: number) =>
  z.array(z.string().trim().min(1).max(maxLen)).max(maxItems);

const salarySchema = z
  .object({
    min: z.number().int().min(0).max(10_000_000),
    max: z.number().int().min(0).max(10_000_000),
    currency: z.enum(CURRENCIES),
  })
  .refine((s) => s.min <= s.max, {
    message: "Minimum salary cannot exceed maximum",
    path: ["min"],
  });

const jobFields = {
  title: z.string().trim().min(2).max(120),
  company: z.string().trim().min(2).max(120),
  location: z.string().trim().min(2).max(120),
  workMode: z.enum(WORK_MODES),
  type: z.enum(JOB_TYPES),
  description: z
    .string()
    .trim()
    .min(30, "Describe the role in at least 30 characters")
    .max(8000),
  requirements: listOf(20, 300),
  skills: listOf(40, 60).transform((s) => normalizeSkills(s)),
  salary: salarySchema.nullable(),
  applyUrl: httpUrl.nullable(),
};

/** POST /api/v1/jobs */
export const createJobSchema = z
  .object({
    ...jobFields,
    requirements: jobFields.requirements.default([]),
    skills: jobFields.skills.default([]),
    salary: jobFields.salary.default(null),
    applyUrl: jobFields.applyUrl.default(null),
  })
  .strict();
export type CreateJobInput = z.infer<typeof createJobSchema>;

/** PATCH /api/v1/jobs/:id: only provided fields change; status lets owners close/reopen. */
export const updateJobSchema = z
  .object({ ...jobFields, status: z.enum(["active", "closed"]) })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");
export type UpdateJobInput = z.infer<typeof updateJobSchema>;

export const jobIdParamSchema = z.object({ id: objectIdSchema });

const csv = z
  .string()
  .optional()
  .transform((v) =>
    v
      ? v
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 10)
      : [],
  );

const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

/** GET /api/v1/jobs?... (also used by the /jobs page). Unknown/empty params are ignored. */
export const listJobsQuerySchema = z.object({
  q: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  type: z.preprocess(emptyToUndefined, z.enum(JOB_TYPES).optional()),
  workMode: z.preprocess(emptyToUndefined, z.enum(WORK_MODES).optional()),
  location: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  skills: csv,
  mine: z.preprocess((v) => v === "1" || v === "true", z.boolean()),
  sort: z.preprocess(emptyToUndefined, z.enum(["newest", "salary"]).default("newest")),
  page: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(1000).default(1),
  ),
  pageSize: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(50).default(JOBS_PAGE_SIZE),
  ),
});
export type ListJobsQuery = z.infer<typeof listJobsQuerySchema>;
