import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One header for every inner page (contacts, broadcasts, automations,
 * settings…) so titles, spacing and action placement match the sidebar's
 * calm style.
 */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-foreground">{title}</h1>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/**
 * Friendly empty state for a page's main list: what this is, why it's
 * empty, and the one thing to do next. Optional numbered steps for
 * first-time users.
 */
export function EmptyPanel({
  icon: Icon,
  title,
  description,
  steps,
  action,
  className,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description?: ReactNode;
  steps?: string[];
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/40 px-6 py-10 text-center",
        className,
      )}
    >
      <div className="flex size-11 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 text-primary">
        <Icon className="size-5" />
      </div>
      <p className="mt-3 text-sm font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>}
      {steps && steps.length > 0 && (
        <ol className="mt-4 grid w-full max-w-md gap-2 text-left sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s} className="flex items-start gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-[11px] text-muted-foreground">
              <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                {i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
