// Small pieces shared by the sign-up and password forms.

const baseInputClassName = [
  "h-11 w-full rounded-lg border bg-muted/50 px-4",
  "text-sm text-foreground",
  "placeholder:text-muted-foreground/60",
  "transition-colors duration-200",
  "focus-visible:ring-2",
].join(" ");

export function getInputClassName(hasError: boolean) {
  const stateClassName = hasError
    ? [
        "border-destructive",
        "hover:border-destructive",
        "focus-visible:border-destructive",
        "focus-visible:ring-destructive/25",
      ].join(" ")
    : [
        "border-border/70",
        "hover:border-border",
        "focus-visible:border-primary",
        "focus-visible:ring-primary/20",
      ].join(" ");

  return `${baseInputClassName} ${stateClassName}`;
}

type FieldErrorProps = {
  id: string;
  message?: string;
};

export function FieldError({ id, message }: FieldErrorProps) {
  if (!message) return null;

  return (
    <p
      id={id}
      role="alert"
      className="flex items-start gap-2 text-xs font-medium leading-relaxed text-destructive"
    >
      <span
        aria-hidden="true"
        className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-destructive/60 text-[10px] font-bold"
      >
        !
      </span>

      <span>{message}</span>
    </p>
  );
}

/** The "message" of a JSON body, if it has one. */
export function getResponseMessage(body: unknown): string | null {
  if (
    typeof body === "object" &&
    body !== null &&
    "message" in body &&
    typeof body.message === "string"
  ) {
    return body.message;
  }

  return null;
}
