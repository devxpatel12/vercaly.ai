import { z } from "zod";
import { objectIdSchema } from "./resume";

export const runMatchesSchema = z
  .object({ resumeId: objectIdSchema.optional() })
  .strict();

export const updateMatchSchema = z
  .object({ status: z.enum(["new", "saved", "dismissed"]) })
  .strict();

export const listMatchesQuerySchema = z.object({
  resumeId: z.preprocess((v) => (v === "" ? undefined : v), objectIdSchema.optional()),
  saved: z.preprocess((v) => v === "1" || v === "true", z.boolean()),
  page: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.coerce.number().int().min(1).max(1000).default(1),
  ),
  pageSize: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.coerce.number().int().min(1).max(50).default(10),
  ),
});
export type ListMatchesQuery = z.infer<typeof listMatchesQuerySchema>;
