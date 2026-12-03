"use client";

import { useEffect, useId, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";
import { Label } from "@careertrack/ui/components/label";

import {
  applicationFormSchema,
  type ApplicationFormValues,
} from "../schemas/application-form-schema";
import { APPLICATION_STATUSES, WORK_MODES, statusLabels, workModeLabels } from "../types";

export const selectClassName =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

type Props = {
  initialValues: ApplicationFormValues;
  /** Hidden when editing: status has its own control on the detail page. */
  showStatus: boolean;
  submitLabel: string;
  submitting: boolean;
  /** Field errors returned by the server (400). */
  serverErrors?: Record<string, string>;
  formError?: string | null;
  /** Extra fields shown below the others. */
  children?: ReactNode;
  onSubmit: (values: ApplicationFormValues) => void;
  onCancel: () => void;
};

const FIELDS = ["companyName", "positionTitle", "jobUrl", "location", "workMode", "status", "appliedAt"] as const;

export function ApplicationForm({
  initialValues,
  showStatus,
  submitLabel,
  submitting,
  serverErrors,
  formError,
  children,
  onSubmit,
  onCancel,
}: Props) {
  const id = useId();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationFormSchema),
    defaultValues: initialValues,
  });

  useEffect(() => {
    if (!serverErrors) return;
    for (const field of FIELDS) {
      const message = serverErrors[field];
      if (message) setError(field, { type: "server", message });
    }
  }, [serverErrors, setError]);

  const field = (name: (typeof FIELDS)[number]) => ({
    id: `${id}-${name}`,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${id}-${name}-error` : undefined,
  });

  const error = (name: (typeof FIELDS)[number]) =>
    errors[name] ? (
      <p id={`${id}-${name}-error`} role="alert" className="text-xs font-medium text-destructive">
        {errors[name]?.message}
      </p>
    ) : null;

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-companyName`}>Company</Label>
          <Input {...field("companyName")} {...register("companyName")} placeholder="e.g. Bank B" autoComplete="off" />
          {error("companyName")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-positionTitle`}>Position</Label>
          <Input {...field("positionTitle")} {...register("positionTitle")} placeholder="e.g. Backend Engineer" autoComplete="off" />
          {error("positionTitle")}
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={`${id}-jobUrl`}>Job link (optional)</Label>
          <Input {...field("jobUrl")} {...register("jobUrl")} type="url" placeholder="https://" autoComplete="off" />
          {error("jobUrl")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-location`}>Location (optional)</Label>
          <Input {...field("location")} {...register("location")} placeholder="e.g. Jakarta" autoComplete="off" />
          {error("location")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-workMode`}>Work mode (optional)</Label>
          <select {...field("workMode")} {...register("workMode")} className={selectClassName}>
            <option value="">Not set</option>
            {WORK_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {workModeLabels[mode]}
              </option>
            ))}
          </select>
          {error("workMode")}
        </div>
        {showStatus && (
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-status`}>Status</Label>
            <select {...field("status")} {...register("status")} className={selectClassName}>
              {APPLICATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {statusLabels[status]}
                </option>
              ))}
            </select>
            {error("status")}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-appliedAt`}>Applied on (optional)</Label>
          <Input {...field("appliedAt")} {...register("appliedAt")} type="date" />
          {error("appliedAt")}
        </div>
      </div>

      {children}

      {formError && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
