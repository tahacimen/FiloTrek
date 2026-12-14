import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A single, app-wide status chip: a soft pill with a leading status dot.
 *
 * Every list/detail screen uses this so the status language reads the same
 * everywhere — green = done, amber = waiting, sky = in progress, slate =
 * closed, red = problem. It accepts the SAME variant union as the existing
 * `*BadgeVariant` maps in `@/lib/labels`, so callers can pass those maps
 * straight through (drop-in replacement for an ad-hoc status <Badge>).
 *
 * Use it ONLY for statuses. Plain tags (e.g. "Pazaryeri", "Tehlikeli Madde")
 * stay on <Badge>.
 */
export type StatusTone =
  | "default"
  | "secondary"
  | "outline"
  | "destructive"
  | "success"
  | "warning";

const toneStyles: Record<StatusTone, string> = {
  default:
    "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-950/40 dark:text-sky-300 dark:ring-sky-400/25",
  secondary:
    "bg-muted text-muted-foreground ring-border dark:ring-border",
  outline: "bg-transparent text-foreground ring-border",
  destructive:
    "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-400/25",
  success:
    "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-400/25",
  warning:
    "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-400/25",
};

const dotStyles: Record<StatusTone, string> = {
  default: "bg-sky-500",
  secondary: "bg-muted-foreground/60",
  outline: "bg-foreground/40",
  destructive: "bg-red-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
};

export function StatusChip({
  variant = "default",
  dot = true,
  icon,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  /** Tone; matches the `*BadgeVariant` maps so they pass straight through. */
  variant?: StatusTone;
  /** Show the leading status dot (default). Ignored when `icon` is given. */
  dot?: boolean;
  /** Optional leading icon shown in place of the dot. */
  icon?: React.ReactNode;
}) {
  return (
    <span
      data-slot="status-chip"
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset [&>svg]:size-3",
        toneStyles[variant],
        className
      )}
      {...props}
    >
      {icon ? (
        icon
      ) : dot ? (
        <span
          aria-hidden
          className={cn("size-1.5 shrink-0 rounded-full", dotStyles[variant])}
        />
      ) : null}
      {children}
    </span>
  );
}
