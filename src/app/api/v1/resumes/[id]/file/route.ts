import { route } from "@/server/lib/api";
import { requirePermission } from "@/server/lib/auth";
import { resumeIdParamSchema } from "@/lib/validations/resume";
import { resumeService } from "@/server/services/resume-service";

type Ctx = RouteContext<"/api/v1/resumes/[id]/file">;

/** Streams the original file after an ownership check. Never a public URL. */
export const GET = route<Ctx>(async (_req, ctx) => {
  const { user } = await requirePermission("resumes:manage");
  const { id } = resumeIdParamSchema.parse(await ctx.params);
  const f = await resumeService.openFile(user._id, id);
  return new Response(f.stream, {
    headers: {
      "Content-Type": f.mimeType,
      "Content-Length": String(f.size),
      // RFC 5987 encoding keeps non-ASCII names safe in the header
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
});
