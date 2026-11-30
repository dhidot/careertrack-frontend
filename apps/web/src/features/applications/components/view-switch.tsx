import Link from "next/link";

/** List / Board switch shown on both application views. */
export function ViewSwitch({ current }: { current: "list" | "board" }) {
  const item = (view: "list" | "board", href: string, label: string) => (
    <Link
      href={href}
      aria-current={current === view ? "page" : undefined}
      className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
        current === view ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <nav aria-label="Application views" className="inline-flex rounded-lg border border-border bg-muted p-0.5">
      {item("list", "/applications", "List")}
      {item("board", "/applications/board", "Board")}
    </nav>
  );
}
