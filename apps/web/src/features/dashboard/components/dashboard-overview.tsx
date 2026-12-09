import Link from "next/link";

import { eventDot, statusTone } from "@/features/applications/lib/status-tone";
import { describeEvent, timeFromNow } from "@/features/applications/lib/timeline-text";
import { statusLabels, type DashboardData } from "@/features/applications/types";

type DashboardOverviewProps = {
  data: DashboardData;
  username?: string;
  /** Injected in tests so relative times are stable. */
  now?: Date;
};

function isHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

type IconName = "briefcase" | "progress" | "award" | "reply";

const ICON_PATHS: Record<IconName, string[]> = {
  briefcase: ["M4 8h16v11H4z", "M9 8V5h6v3", "M4 13h16"],
  progress: ["M4 18l5-6 4 3 7-9", "M15 6h5v5"],
  award: ["M12 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10z", "M9 14l-1 7 4-2 4 2-1-7"],
  reply: ["M10 8L5 12l5 4", "M5 12h9a5 5 0 0 1 5 5v1"],
};

function SummaryIcon({ name }: { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-[18px]"
    >
      {ICON_PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

function formatWhen(iso: string): { day: string; month: string; weekday: string; time: string } {
  const date = new Date(iso);
  return {
    day: date.toLocaleDateString(undefined, { day: "numeric" }),
    month: date.toLocaleDateString(undefined, { month: "short" }),
    weekday: date.toLocaleDateString(undefined, { weekday: "short" }),
    time: date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
  };
}

export function DashboardOverview({ data, username = "there", now = new Date() }: DashboardOverviewProps) {
  const rate = data.response.rate;
  const summary = [
    {
      label: "Active applications",
      icon: "briefcase" as IconName,
      chip: "bg-primary/15 text-ring",
      value: String(data.active),
      caption: `${data.appliedLast7Days} sent in the last 7 days`,
    },
    {
      label: "In progress",
      icon: "progress" as IconName,
      chip: "bg-status-in-process/12 text-status-in-process",
      value: String(data.inProgress),
      caption: "Applied or in process",
    },
    {
      label: "Offers",
      icon: "award" as IconName,
      chip: "bg-status-offer/12 text-status-offer",
      value: String(data.offers),
      caption: "Waiting for your answer",
    },
    {
      label: "Response rate",
      icon: "reply" as IconName,
      chip: "bg-status-applied/12 text-status-applied",
      value: rate === null || rate === undefined ? "—" : `${Math.round(rate * 100)}%`,
      caption:
        data.response.sent === 0
          ? "No applications sent yet"
          : `${data.response.responded} of ${data.response.sent} sent got a reply`,
    },
  ];

  const isNewUser = data.active === 0 && data.recentActivity.length === 0 && data.response.sent === 0;
  const maxCount = Math.max(1, ...data.pipeline.map((p) => p.count));

  return (
    <section className="mx-auto w-full max-w-7xl space-y-8 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Welcome back, {username}</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Your application overview</h2>
          <p className="mt-2 text-sm text-muted-foreground">Where every opportunity stands right now.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/applications/board"
            className="inline-flex h-9 items-center rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted"
          >
            Open board
          </Link>
          <Link
            href="/applications"
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/80"
          >
            Add application
          </Link>
        </div>
      </div>

      {isNewUser ? (
        <div
          data-testid="dashboard-empty-state"
          className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center"
        >
          <h3 className="text-xl font-semibold">Your journey starts here</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Add the first job you are interested in. Your pipeline, upcoming interviews and progress will show up here.
          </p>
          <Link
            href="/applications"
            className="mt-6 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            Add your first application
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {summary.map((item) => (
              <div key={item.label} className="rounded-2xl border border-border bg-card surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium text-muted-foreground sm:text-sm">{item.label}</p>
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${item.chip}`}>
                    <SummaryIcon name={item.icon} />
                  </span>
                </div>
                <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{item.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.caption}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-5">
            <section aria-labelledby="pipeline-title" className="self-start rounded-2xl border border-border bg-card surface p-5 sm:p-6 xl:col-span-2">
              <h3 id="pipeline-title" className="text-base font-semibold">
                Pipeline
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">Active applications by status</p>

              <ul className="mt-6 space-y-4">
                {data.pipeline.map((row) => (
                  <li key={row.status} data-status={row.status}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <span aria-hidden="true" className={`size-2 rounded-full ${statusTone[row.status].dot}`} />
                        {statusLabels[row.status]}
                      </span>
                      <span className="font-medium tabular-nums">{row.count}</span>
                    </div>
                    <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                      {row.count > 0 && (
                        <div
                          className={`h-full rounded-full ${statusTone[row.status].bar}`}
                          style={{ width: `${(row.count / maxCount) * 100}%` }}
                        />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <div className="space-y-5 xl:col-span-3">
              <section aria-labelledby="upcoming-title" className="rounded-2xl border border-border bg-card surface p-5 sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 id="upcoming-title" className="text-base font-semibold">
                    Upcoming
                  </h3>
                  <span className="text-xs text-muted-foreground">Next {data.upcomingDays} days</span>
                </div>

                {data.upcoming.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    Nothing scheduled. Add a date to a step (an interview or a test) and it shows up here.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-border">
                    {data.upcoming.map((item) => {
                      const when = formatWhen(item.scheduledAt);
                      return (
                        <li key={item.stepId} className="flex gap-4 py-3 first:pt-0 last:pb-0">
                          <div className="flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-xl border border-step-current/25 bg-step-current/8 text-center">
                            <p className="w-full bg-step-current/15 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-step-current">
                              {when.month}
                            </p>
                            <p className="pt-1 text-lg leading-none font-semibold tabular-nums">{when.day}</p>
                            <p className="pb-1.5 pt-0.5 text-[10px] text-muted-foreground">{when.weekday}</p>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <Link href={`/applications/${item.applicationId}`} className="font-medium hover:underline">
                                {item.stepName}
                              </Link>
                              <span className="text-xs font-medium text-step-current tabular-nums">{when.time}</span>
                            </div>
                            <p className="truncate text-sm text-muted-foreground">
                              {item.companyName} · {item.positionTitle}
                            </p>
                            {item.location &&
                              (isHttpUrl(item.location) ? (
                                <a
                                  href={item.location}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow"
                                  className="block truncate text-xs text-primary underline-offset-4 hover:underline"
                                >
                                  {item.location}
                                </a>
                              ) : (
                                <p className="truncate text-xs text-muted-foreground">{item.location}</p>
                              ))}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {data.upcomingTotal > data.upcoming.length && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    +{data.upcomingTotal - data.upcoming.length} more in the next {data.upcomingDays} days
                  </p>
                )}
              </section>

              <section aria-labelledby="activity-title" className="rounded-2xl border border-border bg-card surface p-5 sm:p-6">
                <h3 id="activity-title" className="text-base font-semibold">
                  Recent activity
                </h3>
                {data.recentActivity.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">No activity yet.</p>
                ) : (
                  <ul className="mt-4 divide-y divide-border">
                    {data.recentActivity.map((event, index) => (
                      <li key={`${event.applicationId}-${event.occurredAt}-${index}`} className="py-3 first:pt-0 last:pb-0">
                        <Link href={`/applications/${event.applicationId}`} className="group flex gap-3">
                          <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${eventDot(event)}`} />
                          <span className="min-w-0">
                            <span className="block text-sm group-hover:underline">{describeEvent(event)}</span>
                            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                              {event.companyName} · {event.positionTitle} · {timeFromNow(event.occurredAt, now)}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
