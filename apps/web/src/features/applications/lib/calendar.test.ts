import { describe, expect, it } from "vitest";

import type { ScheduledStep } from "../types";
import { dayKey, groupByDay, isAllowedMonth, monthWeeks, rangeOf, shiftMonth } from "./calendar";

describe("calendar", () => {
  it("covers a month with whole weeks starting on Monday", () => {
    const weeks = monthWeeks({ year: 2026, month: 11 });
    expect(dayKey(weeks[0][0])).toBe("2026-11-30");
    expect(dayKey(weeks[weeks.length - 1][6])).toBe("2027-01-03");
    expect(weeks).toHaveLength(5);
  });

  it("handles months of four and six weeks", () => {
    expect(monthWeeks({ year: 2027, month: 1 })).toHaveLength(4);
    expect(monthWeeks({ year: 2026, month: 7 })).toHaveLength(6);
  });

  it("lists every day once and stays within the API limit, all year", () => {
    for (let month = 0; month < 12; month++) {
      const weeks = monthWeeks({ year: 2026, month });
      const keys = weeks.flat().map(dayKey);
      expect(new Set(keys).size).toBe(keys.length);
      expect(weeks.flat().every((d) => d.getHours() === 0)).toBe(true);
      const { from, until } = rangeOf(weeks);
      expect((until.getTime() - from.getTime()) / 86_400_000).toBeLessThanOrEqual(45);
    }
  });

  it("moves across years and stops at the allowed years", () => {
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
    expect(isAllowedMonth({ year: 2098, month: 11 })).toBe(true);
    expect(isAllowedMonth({ year: 2099, month: 0 })).toBe(false);
  });

  it("groups by local day and skips invalid dates", () => {
    const at = (date: string) => ({ scheduledAt: date }) as ScheduledStep;
    const groups = groupByDay([
      at(new Date(2026, 11, 3, 0, 0).toISOString()),
      at(new Date(2026, 11, 3, 23, 59).toISOString()),
      at("broken"),
    ]);
    expect([...groups.keys()]).toEqual(["2026-12-03"]);
    expect(groups.get("2026-12-03")).toHaveLength(2);
  });
});
