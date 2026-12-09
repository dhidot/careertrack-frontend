"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { Button } from "@careertrack/ui/components/button";

import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import { dayKey, groupByDay, isAllowedMonth, monthOf, monthWeeks, rangeOf, shiftMonth, type Month } from "../lib/calendar";
import { getCalendar } from "../lib/career-client";
import { useRefetchOnFocus } from "../lib/use-refetch-on-focus";
import { stepStateLabels, type CalendarData, type ScheduledStep, type StepState } from "../types";

const VISIBLE_PER_DAY = 3;

/** A mark as well as a color, so the state does not depend on color alone. */
const stateMarks: Record<StepState, { mark: string; className: string }> = {
  PENDING: { mark: "○", className: "text-muted-foreground" },
  IN_PROGRESS: { mark: "●", className: "text-step-current" },
  PASSED: { mark: "✓", className: "text-step-passed" },
  FAILED: { mark: "✕", className: "text-step-failed" },
  SKIPPED: { mark: "–", className: "text-muted-foreground" },
};

/** Result of one month; results of another month are never shown. */
type Loaded = { key: string } & ({ kind: "error"; message: string } | { kind: "ready"; data: CalendarData });

const subscribe = () => () => {};

/** "Today" depends on the visitor's time zone, so it renders only in the browser. */
export function CalendarPage() {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  return inBrowser ? <CalendarView /> : <CalendarSkeleton />;
}

function CalendarSkeleton() {
  return (
    <section aria-busy="true" className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8">
      <div className="h-96 animate-pulse rounded-2xl bg-muted" />
    </section>
  );
}

function CalendarView() {
  const [now, setNow] = useState(() => new Date());
  const [month, setMonth] = useState<Month>(() => monthOf(new Date()));
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);

  const key = `${month.year}-${month.month}`;
  const weeks = useMemo(() => monthWeeks(month), [month]);

  useRefetchOnFocus(() => {
    setNow(new Date());
    setReloadKey((k) => k + 1);
  }, false);

  useEffect(() => {
    let active = true;
    const { from, until } = rangeOf(weeks);

    void getCalendar(from, until).then((result) => {
      if (!active) return;
      if (result.ok) {
        setLoaded({ key, kind: "ready", data: result.data });
      } else if (result.kind === "unauthenticated") {
        navigateToLogin();
      } else {
        // A failed background refresh keeps the month that is on screen.
        setLoaded((previous) =>
          previous?.key === key && previous.kind === "ready" ? previous : { key, kind: "error", message: result.message }
        );
      }
    });

    return () => {
      active = false;
    };
  }, [weeks, key, reloadKey]);

  const current = loaded?.key === key ? loaded : null;
  const data = current?.kind === "ready" ? current.data : null;
  const groups = useMemo(() => groupByDay(data?.items ?? []), [data]);

  const todayKey = dayKey(now);
  const title = new Date(month.year, month.month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const agenda = weeks.flat().filter((day) => day.getMonth() === month.month && groups.has(dayKey(day)));
  const monthIsEmpty = data !== null && agenda.length === 0;

  const show = (target: Month) => {
    setMonth(target);
    setExpandedDay(null);
  };

  return (
    <section className="mx-auto w-full max-w-7xl space-y-6 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Calendar</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Scheduled steps of your active applications, in your device&apos;s time zone.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-label="Previous month"
            disabled={!isAllowedMonth(previous)}
            onClick={() => show(previous)}
          >
            ‹
          </Button>
          <h3 aria-live="polite" className="min-w-36 text-center text-base font-semibold">
            {title}
          </h3>
          <Button
            variant="outline"
            size="sm"
            aria-label="Next month"
            disabled={!isAllowedMonth(next)}
            onClick={() => show(next)}
          >
            ›
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const today = new Date();
              setNow(today);
              show(monthOf(today));
            }}
          >
            Today
          </Button>
        </div>
      </div>

      {current === null && <div aria-busy="true" aria-label="Loading calendar" className="h-96 animate-pulse rounded-2xl bg-muted" />}

      {current?.kind === "error" && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
          <p>{current.message}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              setLoaded(null);
              setReloadKey((k) => k + 1);
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {data?.truncated && (
        <p role="status" className="rounded-lg border border-border bg-muted px-4 py-3 text-sm">
          There are too many scheduled steps to show. Only the earliest {data.items.length} are listed.
        </p>
      )}

      {monthIsEmpty && (
        <p className="text-sm text-muted-foreground">
          Nothing scheduled this month. Add a date to a step of an application and it shows up here.
        </p>
      )}

      {data && (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-card surface md:block">
            <table aria-label={title} className="w-full table-fixed border-collapse">
              <thead>
                <tr>
                  {weeks[0].map((day) => (
                    <th key={day.getDay()} scope="col" className="px-2 py-2 text-left text-xs font-medium text-muted-foreground">
                      {day.toLocaleDateString(undefined, { weekday: "short" })}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.map((week) => (
                  <tr key={dayKey(week[0])}>
                    {week.map((day) => {
                      const id = dayKey(day);
                      const items = groups.get(id) ?? [];
                      const expanded = expandedDay === id;
                      const visible = expanded ? items : items.slice(0, VISIBLE_PER_DAY);
                      const inMonth = day.getMonth() === month.month;
                      return (
                        <td
                          key={id}
                          data-day={id}
                          aria-current={id === todayKey ? "date" : undefined}
                          className={`h-28 border-t border-l border-border p-1.5 align-top first:border-l-0 ${inMonth ? "" : "bg-muted/40"}`}
                        >
                          <span
                            className={`inline-flex size-6 items-center justify-center rounded-full text-xs tabular-nums ${
                              id === todayKey
                                ? "bg-primary font-semibold text-primary-foreground"
                                : inMonth
                                  ? ""
                                  : "text-muted-foreground"
                            }`}
                          >
                            {day.getDate()}
                          </span>
                          {items.length > 0 && (
                            <ul className="mt-1 space-y-1">
                              {visible.map((item) => (
                                <li key={item.stepId}>
                                  <GridItem item={item} />
                                </li>
                              ))}
                            </ul>
                          )}
                          {items.length > VISIBLE_PER_DAY && (
                            <button
                              type="button"
                              aria-expanded={expanded}
                              onClick={() => setExpandedDay(expanded ? null : id)}
                              className="mt-1 rounded px-1 text-xs font-medium text-primary hover:underline"
                            >
                              {expanded ? "Show less" : `+${items.length - VISIBLE_PER_DAY} more`}
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {agenda.length > 0 && (
            <ol aria-label={`Schedule for ${title}`} className="space-y-4 md:hidden">
              {agenda.map((day) => {
                const id = dayKey(day);
                return (
                  <li key={id}>
                    <h4 className={`text-sm font-semibold ${id === todayKey ? "text-primary" : ""}`}>
                      {day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
                      {id === todayKey && " (today)"}
                    </h4>
                    <ul className="mt-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card surface">
                      {groups.get(id)?.map((item) => (
                        <li key={item.stepId}>
                          <AgendaItem item={item} />
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </section>
  );
}

function timeOf(item: ScheduledStep): string {
  return new Date(item.scheduledAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function StateMark({ state }: { state: StepState }) {
  return (
    <span className={stateMarks[state].className}>
      <span aria-hidden="true">{stateMarks[state].mark}</span>
      <span className="sr-only">{stepStateLabels[state]}</span>
    </span>
  );
}

function GridItem({ item }: { item: ScheduledStep }) {
  return (
    <Link
      href={`/applications/${item.applicationId}`}
      title={`${timeOf(item)} ${item.stepName}, ${item.companyName} (${stepStateLabels[item.state]})`}
      className="block rounded-md bg-muted px-1.5 py-1 text-xs hover:bg-accent"
    >
      <span className="block truncate">
        <StateMark state={item.state} /> <span className="tabular-nums">{timeOf(item)}</span>{" "}
        <span className="font-medium">{item.stepName}</span>
      </span>
      <span className="block truncate text-muted-foreground">{item.companyName}</span>
    </Link>
  );
}

function AgendaItem({ item }: { item: ScheduledStep }) {
  return (
    <Link href={`/applications/${item.applicationId}`} className="flex gap-3 px-4 py-3 hover:bg-muted/60">
      <span className="w-16 shrink-0 text-sm tabular-nums">{timeOf(item)}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium wrap-anywhere">{item.stepName}</span>
        <span className="block text-sm wrap-anywhere text-muted-foreground">
          {item.companyName} · {item.positionTitle}
        </span>
        {item.location && <span className="block truncate text-xs text-muted-foreground">{item.location}</span>}
        <span className={`block text-xs ${stateMarks[item.state].className}`}>
          <span aria-hidden="true">{stateMarks[item.state].mark}</span> {stepStateLabels[item.state]}
        </span>
      </span>
    </Link>
  );
}
