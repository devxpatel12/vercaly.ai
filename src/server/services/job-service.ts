import "server-only";
import { Types } from "mongoose";
import { MAX_ACTIVE_POSTINGS_PER_USER } from "@/lib/constants";
import { approxUsd } from "@/lib/salary";
import type { JobDto, JobListDto } from "@/lib/types/job";
import type {
  CreateJobInput,
  ListJobsQuery,
  UpdateJobInput,
} from "@/lib/validations/job";
import type { JobDoc } from "@/server/db/models/job";
import { AppError, notFound } from "@/server/lib/errors";
import { jobRepository } from "@/server/repositories/job-repository";
import { matchRepository } from "@/server/repositories/match-repository";

export function toJobDto(j: JobDoc, viewerId: Types.ObjectId): JobDto {
  return {
    id: String(j._id),
    title: j.title,
    company: j.company,
    location: j.location,
    workMode: j.workMode,
    type: j.type,
    description: j.description,
    requirements: j.requirements ?? [],
    skills: j.skills ?? [],
    salary:
      j.salary?.min != null
        ? { min: j.salary.min, max: j.salary.max!, currency: j.salary.currency! }
        : undefined,
    applyUrl: j.applyUrl ?? undefined,
    status: j.status,
    source: j.source,
    postedAt: j.postedAt.toISOString(),
    isOwner: j.postedBy != null && String(j.postedBy) === String(viewerId),
  };
}

export const jobService = {
  countActive: () => jobRepository.countActive(),
  countActiveForOwner: (ownerId: Types.ObjectId) =>
    jobRepository.countActiveForOwner(ownerId),

  async list(viewerId: Types.ObjectId, query: ListJobsQuery): Promise<JobListDto> {
    const { items, total } = await jobRepository.search(viewerId, query);
    return {
      items: items.map((j) => toJobDto(j, viewerId)),
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  },

  /** Active jobs are visible to every signed-in user; closed jobs only to their owner. */
  async get(viewerId: Types.ObjectId, id: string): Promise<JobDto> {
    const job = await jobRepository.findById(id);
    const dto = job && toJobDto(job, viewerId);
    if (!dto || (dto.status === "closed" && !dto.isOwner)) throw notFound("Job");
    return dto;
  },

  async create(userId: Types.ObjectId, input: CreateJobInput): Promise<JobDto> {
    if (
      (await jobRepository.countActiveForOwner(userId)) >= MAX_ACTIVE_POSTINGS_PER_USER
    ) {
      throw new AppError(
        "CONFLICT",
        `You can have up to ${MAX_ACTIVE_POSTINGS_PER_USER} active postings. Close one to post another.`,
      );
    }
    const job = await jobRepository.create({
      ...input,
      salaryUsdMax: input.salary
        ? approxUsd(input.salary.max, input.salary.currency)
        : null,
      postedBy: userId,
    });
    return toJobDto(job, userId);
  },

  async update(
    userId: Types.ObjectId,
    id: string,
    input: UpdateJobInput,
  ): Promise<JobDto> {
    // Reopening counts against the active-postings cap too.
    if (input.status === "active") {
      const existing = await jobRepository.findById(id);
      if (
        existing &&
        String(existing.postedBy) === String(userId) &&
        existing.status === "closed"
      ) {
        if (
          (await jobRepository.countActiveForOwner(userId)) >=
          MAX_ACTIVE_POSTINGS_PER_USER
        ) {
          throw new AppError(
            "CONFLICT",
            `You can have up to ${MAX_ACTIVE_POSTINGS_PER_USER} active postings.`,
          );
        }
      }
    }
    const set: Parameters<typeof jobRepository.updateForOwner>[2] = { ...input };
    if (input.salary !== undefined) {
      set.salaryUsdMax = input.salary
        ? approxUsd(input.salary.max, input.salary.currency)
        : null;
    }
    const updated = await jobRepository.updateForOwner(userId, id, set);
    // Not found, not yours, or a seeded job: indistinguishable on purpose.
    if (!updated) throw notFound("Job");
    return toJobDto(updated, userId);
  },

  async remove(userId: Types.ObjectId, id: string): Promise<void> {
    if (!(await jobRepository.deleteForOwner(userId, id))) throw notFound("Job");
    await matchRepository.deleteByJob(new Types.ObjectId(id)); // id is valid: deleteForOwner matched it
  },

  /** Account deletion: remove the user's postings. */
  async deleteAllForOwner(userId: Types.ObjectId): Promise<void> {
    for (const jobId of await jobRepository.idsForOwner(userId))
      await matchRepository.deleteByJob(jobId);
    await jobRepository.deleteAllForOwner(userId);
  },
};
