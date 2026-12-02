export function AdminBrand() {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="flex size-9 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground"
      >
        CT
      </span>
      <span className="text-lg font-semibold tracking-tight">careertrack.</span>
      <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-semibold tracking-wider text-muted-foreground">
        ADMIN
      </span>
    </div>
  );
}
