import { z } from "zod";
import { objectIdSchema } from "./resume";

export const skillGapQuerySchema = z.object({
  resumeId: z.preprocess((v) => (v === "" ? undefined : v), objectIdSchema.optional()),
});
export const generatePlanSchema = z
  .object({ resumeId: objectIdSchema.optional() })
  .strict();
