'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { animate, useInView, useMotionValue } from 'framer-motion';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import type { ComponentType } from 'react';
import { cn } from '@/lib/utils';

export type MetricTone = 'emerald' | 'sky' | 'amber' | 'violet' | 'rose' | 'primary';

/** Icon tile per tone: a soft tint with the tone's ink. */
const TONE_TILE: Record<MetricTone, string> = {
  primary: "bg-primary/10 text-primary",
  emerald: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  sky: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  amber: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  violet: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  rose: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
};

interface MetricCardProps {
  title: string;
  /** Pre-formatted value for display (e.g. "42" or "$1,250"). */
  value: string;
  icon: ComponentType<{ className?: string }>;
  /**
   * Delta-mode secondary row: arrow + delta text. Omit when the metric
   * doesn't have a sensible comparison (e.g. total pipeline value).
   */
  delta?: {
    /** Positive / negative / zero drives arrow + color. */
    sign: number;
    /** Pre-formatted delta, e.g. "+3 vs yesterday". */
    label: string;
  };
  /** Used instead of `delta` when the metric has a static subtitle. */
  subtitle?: string;
  /** Visual accent tone. Defaults to 'primary'. */
  tone?: MetricTone;
}

export function MetricCard({
  title,
  value,
  icon: Icon,
  delta,
  subtitle,
  tone = 'primary',
}: MetricCardProps) {
  const tile = TONE_TILE[tone] ?? TONE_TILE.primary;

  return (
    <div className="relative rounded-xl border border-border bg-card p-4 shadow-xs transition-shadow duration-200 hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate pt-1 text-[13px] font-medium text-muted-foreground">{title}</p>
        <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", tile)}>
          <Icon className="size-4" />
        </span>
      </div>
      <AnimatedNumber value={value} />
      <div className="mt-2 min-h-5">
        {delta ? (
          <DeltaRow sign={delta.sign} label={delta.label} />
        ) : subtitle ? (
          <p className="text-muted-foreground text-xs font-medium truncate">
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Count-up value that strips a leading currency symbol (and thousands
 * separators), counts the integer up once in view, then re-formats with
 * the original grouping/fraction style. Non-numeric values (e.g. "4.2k")
 * render statically so nothing is ever displayed wrong.
 */
function AnimatedNumber({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const mv = useMotionValue(0);
  const [display, setDisplay] = useState(() => {
    const parsed = parseDisplayNumber(value);
    return parsed ? formatDisplayNumber(0, parsed) : value;
  });

  const parsed = useMemo(() => parseDisplayNumber(value), [value]);
  const target = parsed?.numeric;

  useEffect(() => {
    if (!inView || target == null) return;
    const controls = animate(mv, target, {
      duration: 1,
      ease: 'easeOut',
      onUpdate: (v) => {
        if (parsed) setDisplay(formatDisplayNumber(Math.round(v), parsed));
      },
    });
    return () => controls.stop();
  }, [inView, target, mv, parsed]);

  return (
    <span
      ref={ref}
      className="app-title mt-2 block text-[1.625rem] tabular-nums text-foreground sm:text-[1.875rem]"
    >
      {display}
    </span>
  );
}

interface ParsedDisplay {
  prefix: string;
  suffix: string;
  numeric: number;
  fractionDigits: number;
  grouping: boolean;
}

function parseDisplayNumber(value: string): ParsedDisplay | null {
  const m = value.match(/^([^\d,]*)([\d,]+(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const numeric = parseFloat(m[2].replace(/,/g, ''));
  if (!Number.isFinite(numeric)) return null;
  return {
    prefix: m[1],
    suffix: m[3],
    numeric,
    fractionDigits: m[2].match(/\.(\d+)/)?.[1].length ?? 0,
    grouping: m[2].includes(','),
  };
}

function formatDisplayNumber(v: number, parsed: ParsedDisplay): string {
  const body = parsed.grouping
    ? v.toLocaleString(undefined, {
        maximumFractionDigits: parsed.fractionDigits,
      })
    : v.toFixed(parsed.fractionDigits);
  return `${parsed.prefix}${body}${parsed.suffix}`;
}

function DeltaRow({ sign, label }: { sign: number; label: string }) {
  const isPositive = sign > 0;
  const isNegative = sign < 0;

  const tone = isPositive
    ? 'text-emerald-700 bg-emerald-500/10 dark:text-emerald-400'
    : isNegative
      ? 'text-rose-700 bg-rose-500/10 dark:text-rose-400'
      : 'text-muted-foreground bg-muted/50';

  const Arrow = isPositive ? ArrowUp : isNegative ? ArrowDown : Minus;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold',
        tone
      )}
    >
      <Arrow className="size-3" aria-hidden />
      <span className="tabular-nums">{label}</span>
    </div>
  );
}
