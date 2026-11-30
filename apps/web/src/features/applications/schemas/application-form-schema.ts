import { z } from "zod";

import type { ApplicationInput } from "../lib/career-client";
import { APPLICATION_STATUSES, WORK_MODES } from "../types";

/** Mirrors career-service validation so most errors show before sending. */
export const applicationFormSchema = z.object({
  companyName: z.string().trim().min(1, "Company is required").max(150, "At most 150 characters"),
  positionTitle: z.string().trim().min(1, "Position is required").max(150, "At most 150 characters"),
  jobUrl: z
    .string()
    .trim()
    .max(2048, "Link is too long")
    .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Use a link starting with http:// or https://"),
  location: z.string().trim().max(150, "At most 150 characters"),
  workMode: z.enum(["", ...WORK_MODES]),
  status: z.enum(APPLICATION_STATUSES),
  appliedAt: z
    .string()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date"),
});

export type ApplicationFormValues = z.infer<typeof applicationFormSchema>;

export const emptyApplicationForm: ApplicationFormValues = {
  companyName: "",
  positionTitle: "",
  jobUrl: "",
  location: "",
  workMode: "",
  status: "WISHLIST",
  appliedAt: "",
};

/** Blank optional fields become null, matching the API. */
export function toApplicationInput(values: ApplicationFormValues): ApplicationInput {
  return {
    companyName: values.companyName.trim(),
    positionTitle: values.positionTitle.trim(),
    jobUrl: values.jobUrl.trim() || null,
    location: values.location.trim() || null,
    workMode: values.workMode || null,
    appliedAt: values.appliedAt || null,
  };
}
