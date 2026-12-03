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

/** Where an application is in its steps (same rules as the web tracker). */
export const stepProgressSchema = z.object({
  kind: z.enum(["ACTIVE", "NEXT", "STOPPED", "COMPLETE"]),
  stepName: z.string().nullable().optional(),
  stepIndex: z.number().int(),
  done: z.number().int().nonnegative(),
  total: z.number().int().positive(),
});

export type StepProgressSummary = z.infer<typeof stepProgressSchema>;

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
  progress: stepProgressSchema.nullable().optional(),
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

/** Mirrors career-service limits. */
export const MAX_NOTES = 100;
export const MAX_NOTE_LENGTH = 5000;

export const noteSchema = z.object({
  id: z.string().uuid(),
  body: z.string(),
  version: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Note = z.infer<typeof noteSchema>;

/** Mirrors career-service limits. */
export const MAX_TEMPLATES = 20;

export const stepTemplateSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  stepNames: z.array(z.string()),
  version: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type StepTemplate = z.infer<typeof stepTemplateSchema>;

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

export const boardSchema = z.object({
  perColumn: z.number().int().positive(),
  columns: z.array(
    z.object({
      status: applicationStatusSchema,
      total: z.number().int().nonnegative(),
      items: z.array(applicationSummarySchema),
    })
  ),
});

export type Board = z.infer<typeof boardSchema>;
export type BoardColumn = Board["columns"][number];

/** A step with a date, together with its application. */
export const scheduledStepSchema = z.object({
  applicationId: z.string().uuid(),
  companyName: z.string(),
  positionTitle: z.string(),
  stepId: z.string().uuid(),
  stepName: z.string(),
  state: stepStateSchema,
  scheduledAt: z.string(),
  location: z.string().nullable().optional(),
});

export type ScheduledStep = z.infer<typeof scheduledStepSchema>;

export const calendarSchema = z.object({
  items: z.array(scheduledStepSchema),
  /** True when the range holds more items than were returned. */
  truncated: z.boolean(),
});

export type CalendarData = z.infer<typeof calendarSchema>;

export const dashboardSchema = z.object({
  pipeline: z.array(z.object({ status: applicationStatusSchema, count: z.number().int().nonnegative() })),
  active: z.number().int().nonnegative(),
  inProgress: z.number().int().nonnegative(),
  offers: z.number().int().nonnegative(),
  appliedLast7Days: z.number().int().nonnegative(),
  response: z.object({
    sent: z.number().int().nonnegative(),
    responded: z.number().int().nonnegative(),
    rate: z.number().min(0).max(1).nullable().optional(),
  }),
  upcoming: z.array(scheduledStepSchema),
  upcomingTotal: z.number().int().nonnegative(),
  upcomingDays: z.number().int().positive(),
  recentActivity: z.array(
    timelineEntrySchema.extend({
      applicationId: z.string().uuid(),
      companyName: z.string(),
      positionTitle: z.string(),
    })
  ),
});

export type DashboardData = z.infer<typeof dashboardSchema>;
