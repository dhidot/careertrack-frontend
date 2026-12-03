import type { ScheduledStep } from "../types";

/** `month` is 0-11, as in Date. */
export type Month = { year: number; month: number };

/** Months the API accepts, with room for the extra days around them. */
const FIRST_YEAR = 2001;
const LAST_YEAR = 2098;

export function monthOf(date: Date): Month {
  return { year: date.getFullYear(), month: date.getMonth() };
}

export function shiftMonth({ year, month }: Month, by: number): Month {
  return monthOf(new Date(year, month + by, 1));
}

export function isAllowedMonth({ year }: Month): boolean {
  return year >= FIRST_YEAR && year <= LAST_YEAR;
}

/**
 * Whole weeks (Monday first) covering the month, at local midnight. Days are
 * built from calendar parts, never by adding 24 hours, so a day that is 23 or
 * 25 hours long (daylight saving) is not skipped or repeated.
 */
export function monthWeeks({ year, month }: Month): Date[][] {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const count = Math.ceil((lead + days) / 7);
  return Array.from({ length: count }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => new Date(year, month, 1 - lead + week * 7 + day))
  );
}

/** Range to load for the weeks shown; the end is not included. */
export function rangeOf(weeks: Date[][]): { from: Date; until: Date } {
  const last = weeks[weeks.length - 1][6];
  return {
    from: weeks[0][0],
    until: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1),
  };
}

/** Local calendar day, e.g. "2026-12-03". */
export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function groupByDay(items: ScheduledStep[]): Map<string, ScheduledStep[]> {
  const groups = new Map<string, ScheduledStep[]>();
  for (const item of items) {
    const date = new Date(item.scheduledAt);
    if (Number.isNaN(date.getTime())) continue;
    const key = dayKey(date);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}
