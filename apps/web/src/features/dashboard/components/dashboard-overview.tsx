import Link from "next/link";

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

function formatWhen(iso: string): { day: string; time: string } {
  const date = new Date(iso);
  return {
    day: date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }),
    time: date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
  };
}

export function DashboardOverview({ data, username = "there", now = new Date() }: DashboardOverviewProps) {
  const rate = data.response.rate;
  const summary = [
    {
      label: "Active applications",
      value: String(data.active),
      caption: `${data.appliedLast7Days} sent in the last 7 days`,
    },
    { label: "In progress", value: String(data.inProgress), caption: "Applied or in process" },
    { label: "Offers", value: String(data.offers), caption: "Waiting for your answer" },
    {
      label: "Response rate",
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
              <div key={item.label} className="rounded-2xl border border-border bg-card p-5">
                <p className="text-xs font-medium text-muted-foreground sm:text-sm">{item.label}</p>
                <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{item.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.caption}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-5">
            <section aria-labelledby="pipeline-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6 xl:col-span-2">
              <h3 id="pipeline-title" className="text-base font-semibold">
                Pipeline
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">Active applications by status</p>

              <ul className="mt-6 space-y-4">
                {data.pipeline.map((row) => (
                  <li key={row.status} data-status={row.status}>
                    <div className="flex items-center justify-between text-sm">
                      <span>{statusLabels[row.status]}</span>
                      <span className="font-medium tabular-nums">{row.count}</span>
                    </div>
                    <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                      {row.count > 0 && (
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${(row.count / maxCount) * 100}%` }}
                        />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <div className="space-y-5 xl:col-span-3">
              <section aria-labelledby="upcoming-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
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
                          <div className="w-20 shrink-0 text-xs">
                            <p className="font-semibold text-step-current">{when.day}</p>
                            <p className="text-muted-foreground tabular-nums">{when.time}</p>
                          </div>
                          <div className="min-w-0 flex-1">
                            <Link href={`/applications/${item.applicationId}`} className="font-medium hover:underline">
                              {item.stepName}
                            </Link>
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

              <section aria-labelledby="activity-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                <h3 id="activity-title" className="text-base font-semibold">
                  Recent activity
                </h3>
                {data.recentActivity.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">No activity yet.</p>
                ) : (
                  <ul className="mt-4 divide-y divide-border">
                    {data.recentActivity.map((event, index) => (
                      <li key={`${event.applicationId}-${event.occurredAt}-${index}`} className="py-3 first:pt-0 last:pb-0">
                        <Link href={`/applications/${event.applicationId}`} className="group block">
                          <p className="text-sm group-hover:underline">{describeEvent(event)}</p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {event.companyName} · {event.positionTitle} · {timeFromNow(event.occurredAt, now)}
                          </p>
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
