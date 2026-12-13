import { NextResponse } from "next/server";
import { route } from "@/server/lib/api";
import { AppError } from "@/server/lib/errors";
import { requirePermission } from "@/server/lib/auth";
import { uploadTitleSchema } from "@/lib/validations/resume";
import { resumeService } from "@/server/services/resume-service";

export const GET = route(async () => {
  const { user } = await requirePermission("resumes:manage");
  return NextResponse.json({ data: await resumeService.list(user._id) });
});

/** multipart/form-data: `file` (PDF/DOCX), optional `title`. */
export const POST = route(async (req) => {
  const { user } = await requirePermission("resumes:manage");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new AppError("BAD_REQUEST", "Expected multipart/form-data");
  }
  const file = form.get("file");
  if (!(file instanceof File))
    throw new AppError("VALIDATION_ERROR", "A file is required.");
  const rawTitle = form.get("title");
  const title = uploadTitleSchema.parse(
    typeof rawTitle === "string" && rawTitle ? rawTitle : undefined,
  );

  const resume = await resumeService.upload(user._id, file, { title, plan: user.plan });
  return NextResponse.json({ data: resume }, { status: 201 });
});
