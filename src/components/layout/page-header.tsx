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
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="hc-display text-[2rem] sm:text-[2.4rem] text-foreground">{title}</h1>
        {description && <p className="mt-1.5 max-w-[70ch] text-sm text-muted-foreground">{description}</p>}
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
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-input bg-card px-6 py-12 text-center",
        className,
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-[14px] rounded-bl-[4px] bg-primary text-primary-foreground">
        <Icon className="size-5" />
      </div>
      <p className="hc-display mt-4 text-2xl text-foreground">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {steps && steps.length > 0 && (
        <ol className="mt-4 grid w-full max-w-md gap-2 text-left sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s} className="flex items-start gap-2 rounded-lg bg-muted px-2.5 py-2 text-xs text-foreground/80">
              <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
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
