'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { animate, useInView, useMotionValue } from 'framer-motion';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import type { ComponentType } from 'react';
import { cn } from '@/lib/utils';

export type MetricTone = 'emerald' | 'coral' | 'amber' | 'lavender' | 'sky' | 'violet' | 'rose' | 'primary';

/** Filled tile per tone (soft bento palette). Ink colours keep 4.5:1+. */
const TONE_TILE: Record<MetricTone, { tile: string; ink: string; chip: string }> = {
  primary: { tile: "bg-tile-green", ink: "text-tile-green-ink", chip: "bg-white/15" },
  emerald: { tile: "bg-tile-green", ink: "text-tile-green-ink", chip: "bg-white/15" },
  coral: { tile: "bg-tile-coral", ink: "text-tile-coral-ink", chip: "bg-black/10" },
  rose: { tile: "bg-tile-coral", ink: "text-tile-coral-ink", chip: "bg-black/10" },
  amber: { tile: "bg-tile-amber", ink: "text-tile-amber-ink", chip: "bg-black/10" },
  lavender: { tile: "bg-tile-lavender", ink: "text-tile-lavender-ink", chip: "bg-white/15" },
  violet: { tile: "bg-tile-lavender", ink: "text-tile-lavender-ink", chip: "bg-white/15" },
  sky: { tile: "bg-tile-lavender", ink: "text-tile-lavender-ink", chip: "bg-white/15" },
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
  const t = TONE_TILE[tone] ?? TONE_TILE.primary;

  return (
    <div
      className={cn(
        "relative flex min-h-[9.5rem] flex-col overflow-hidden rounded-[1.25rem] p-4 shadow-[0_8px_24px_-12px_rgb(28_35_51/0.35)] transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 sm:p-5",
        t.tile,
        t.ink,
      )}
    >
      {/* Decorative rings, echoing the reference tiles */}
      <span aria-hidden className="pointer-events-none absolute -right-6 -bottom-8 size-28 rounded-full border-[10px] border-current opacity-[0.08]" />
      <div className="flex items-start justify-between gap-2">
        <span aria-hidden className={cn("flex size-9 items-center justify-center rounded-full", t.chip)}>
          <Icon className="size-4" />
        </span>
      </div>
      <AnimatedNumber value={value} />
      <p className="mt-1 truncate text-[13px] font-semibold opacity-90">{title}</p>
      <div className="mt-2 min-h-6">
        {delta ? (
          <DeltaRow sign={delta.sign} label={delta.label} chip={t.chip} />
        ) : subtitle ? (
          <p className="truncate text-xs font-medium opacity-80">{subtitle}</p>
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
      className="app-title mt-auto block pt-4 text-[1.75rem] tabular-nums sm:text-[2rem]"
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

function DeltaRow({ sign, label, chip }: { sign: number; label: string; chip: string }) {
  const Arrow = sign > 0 ? ArrowUp : sign < 0 ? ArrowDown : Minus;
  return (
    <div
      title={label}
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold',
        chip
      )}
    >
      <Arrow className="size-3 shrink-0" aria-hidden />
      <span className="truncate tabular-nums">{label}</span>
    </div>
  );
}
