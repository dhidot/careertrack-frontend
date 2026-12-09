
"use client";

import { usePathname } from "next/navigation";

import { ThemeToggle } from "@careertrack/ui/components/theme-toggle";

import { ProfileMenu } from "./profile-menu";

const SECTION_TITLES: [prefix: string, title: string][] = [
  ["/dashboard", "Overview"],
  ["/applications", "Applications"],
  ["/templates", "Templates"],
  ["/cv", "My CV"],
  ["/calendar", "Calendar"],
  ["/settings", "Account settings"],
];

/** The header title for a page, from the first part of its path. */
export function sectionTitle(pathname: string | null): string {
  const match = SECTION_TITLES.find(
    ([prefix]) => pathname === prefix || pathname?.startsWith(`${prefix}/`)
  );
  return match ? match[1] : "CareerTrack";
}

type AppHeaderProps = {
  mobileOpen: boolean;
  onOpenMobile: () => void;
};

export function AppHeader({
  mobileOpen,
  onOpenMobile,
}: AppHeaderProps) {
  const pathname = usePathname();

  return (
    <header className="flex h-20 shrink-0 items-center justify-between gap-4 border-b border-border bg-background/60 px-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          aria-label="Open navigation"
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation-panel"
          onClick={onOpenMobile}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:bg-muted lg:hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="h-5 w-5"
          >
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>

        <div className="min-w-0">
          <p className="truncate text-xs text-muted-foreground">
            CareerTrack Workspace
          </p>
          <h1 className="truncate text-lg font-semibold tracking-tight">
            {sectionTitle(pathname)}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <ThemeToggle />

        <div
          aria-hidden="true"
          className="h-7 w-px bg-border"
        />

        <ProfileMenu />
      </div>
    </header>
  );
}
