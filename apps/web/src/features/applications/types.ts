import { z } from "zod";

export const APPLICATION_STATUSES = [
  "WISHLIST",
  "APPLIED",
  "IN_PROCESS",
  "OFFER",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
] as const;

export const WORK_MODES = ["ONSITE", "HYBRID", "REMOTE"] as const;

export const applicationStatusSchema = z.enum(APPLICATION_STATUSES);
export const workModeSchema = z.enum(WORK_MODES);

export type ApplicationStatus = z.infer<typeof applicationStatusSchema>;
export type WorkMode = z.infer<typeof workModeSchema>;

export const statusLabels: Record<ApplicationStatus, string> = {
  WISHLIST: "Wishlist",
  APPLIED: "Applied",
  IN_PROCESS: "In process",
  OFFER: "Offer",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

export const workModeLabels: Record<WorkMode, string> = {
  ONSITE: "On-site",
  HYBRID: "Hybrid",
  REMOTE: "Remote",
};

export const applicationSummarySchema = z.object({
  id: z.string().uuid(),
  companyName: z.string(),
  positionTitle: z.string(),
  status: applicationStatusSchema,
  workMode: workModeSchema.nullable().optional(),
  location: z.string().nullable().optional(),
  appliedAt: z.string().nullable().optional(),
  archived: z.boolean(),
  version: z.number().int().nonnegative(),
  updatedAt: z.string(),
});

export const applicationDetailSchema = z.object({
  id: z.string().uuid(),
  companyName: z.string(),
  positionTitle: z.string(),
  jobUrl: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  workMode: workModeSchema.nullable().optional(),
  status: applicationStatusSchema,
  appliedAt: z.string().nullable().optional(),
  archived: z.boolean(),
  archivedAt: z.string().nullable().optional(),
  version: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const pageSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    page: z.number(),
    size: z.number(),
    totalItems: z.number(),
    totalPages: z.number(),
  });

export const timelineEntrySchema = z.object({
  type: z.enum(["CREATED", "UPDATED", "STATUS_CHANGED", "ARCHIVED", "UNARCHIVED"]),
  fromStatus: applicationStatusSchema.nullable().optional(),
  toStatus: applicationStatusSchema.nullable().optional(),
  occurredAt: z.string(),
});

export type ApplicationSummary = z.infer<typeof applicationSummarySchema>;
export type ApplicationDetail = z.infer<typeof applicationDetailSchema>;
export type ApplicationPage = z.infer<ReturnType<typeof pageSchema<typeof applicationSummarySchema>>>;
export type TimelineEntry = z.infer<typeof timelineEntrySchema>;
