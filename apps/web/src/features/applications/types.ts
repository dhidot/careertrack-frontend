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

export const STEP_STATES = ["PENDING", "IN_PROGRESS", "PASSED", "FAILED", "SKIPPED"] as const;
export const stepStateSchema = z.enum(STEP_STATES);
export type StepState = z.infer<typeof stepStateSchema>;

export const stepStateLabels: Record<StepState, string> = {
  PENDING: "Not started",
  IN_PROGRESS: "In progress",
  PASSED: "Passed",
  FAILED: "Failed",
  SKIPPED: "Skipped",
};

export const MAX_STEPS = 30;

export const stepSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  position: z.number().int().nonnegative(),
  state: stepStateSchema,
  scheduledAt: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
  version: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Step = z.infer<typeof stepSchema>;

export const timelineEntrySchema = z.object({
  type: z.enum([
    "CREATED",
    "UPDATED",
    "STATUS_CHANGED",
    "ARCHIVED",
    "UNARCHIVED",
    "STEP_ADDED",
    "STEP_UPDATED",
    "STEP_STATE_CHANGED",
    "STEP_REMOVED",
    "STEPS_REORDERED",
  ]),
  fromStatus: applicationStatusSchema.nullable().optional(),
  toStatus: applicationStatusSchema.nullable().optional(),
  stepName: z.string().nullable().optional(),
  fromStepState: stepStateSchema.nullable().optional(),
  toStepState: stepStateSchema.nullable().optional(),
  occurredAt: z.string(),
});

export type ApplicationSummary = z.infer<typeof applicationSummarySchema>;
export type ApplicationDetail = z.infer<typeof applicationDetailSchema>;
export type ApplicationPage = z.infer<ReturnType<typeof pageSchema<typeof applicationSummarySchema>>>;
export type TimelineEntry = z.infer<typeof timelineEntrySchema>;
