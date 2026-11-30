"use client";

import { useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@careertrack/ui/components/button";
import { Input } from "@careertrack/ui/components/input";
import { Label } from "@careertrack/ui/components/label";

import type { StepInput } from "../lib/career-client";
import { fromLocalInput } from "../lib/step-suggestion";
import { STEP_STATES, stepStateLabels } from "../types";
import { selectClassName } from "./application-form";

/** Mirrors career-service validation. */
export const stepFormSchema = z.object({
  name: z.string().trim().min(1, "Step name is required").max(100, "At most 100 characters"),
  state: z.enum(STEP_STATES),
  scheduledAt: z.string(),
  location: z.string().trim().max(200, "At most 200 characters"),
  note: z.string().trim().max(2000, "At most 2000 characters"),
});

export type StepFormValues = z.infer<typeof stepFormSchema>;

export const emptyStepForm: StepFormValues = {
  name: "",
  state: "PENDING",
  scheduledAt: "",
  location: "",
  note: "",
};

export function toStepInput(values: StepFormValues): StepInput {
  return {
    name: values.name.trim(),
    state: values.state,
    scheduledAt: fromLocalInput(values.scheduledAt),
    location: values.location.trim() || null,
    note: values.note.trim() || null,
  };
}

type Props = {
  initialValues: StepFormValues;
  submitLabel: string;
  submitting: boolean;
  onSubmit: (values: StepFormValues) => void;
  onCancel: () => void;
};

export function StepForm({ initialValues, submitLabel, submitting, onSubmit, onCancel }: Props) {
  const id = useId();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<StepFormValues>({
    resolver: zodResolver(stepFormSchema),
    defaultValues: initialValues,
  });

  const error = (name: keyof StepFormValues) =>
    errors[name] ? (
      <p id={`${id}-${name}-error`} role="alert" className="text-xs font-medium text-destructive">
        {errors[name]?.message}
      </p>
    ) : null;

  const field = (name: keyof StepFormValues) => ({
    id: `${id}-${name}`,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${id}-${name}-error` : undefined,
  });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-name`}>Step name</Label>
          <Input {...field("name")} {...register("name")} placeholder="e.g. Psychotest" autoComplete="off" />
          {error("name")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-state`}>Progress</Label>
          <select {...field("state")} {...register("state")} className={selectClassName}>
            {STEP_STATES.map((state) => (
              <option key={state} value={state}>
                {stepStateLabels[state]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-scheduledAt`}>Schedule (optional)</Label>
          <Input {...field("scheduledAt")} {...register("scheduledAt")} type="datetime-local" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-location`}>Place or link (optional)</Label>
          <Input {...field("location")} {...register("location")} placeholder="Office address or meeting link" autoComplete="off" />
          {error("location")}
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={`${id}-note`}>Note (optional)</Label>
          <textarea
            {...field("note")}
            {...register("note")}
            rows={2}
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
          {error("note")}
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
