'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MotionConfig, motion, type Variants } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import {
  MessageSquare,
  UserPlus,
  DollarSign,
  Send,
  Coins,
  Clock,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { WelcomeGuide } from '@/components/dashboard/welcome-guide';
import { SetupChecklist } from '@/components/dashboard/setup-checklist';

import {
  loadActivity,
  loadConversationsSeries,
  loadMetrics,
  loadPipelineDonut,
  loadResponseTime,
} from '@/lib/dashboard/queries';
import type {
  ActivityItem,
  ConversationsSeriesPoint,
  MetricsBundle,
  PipelineDonutData,
  ResponseTimeSummary,
} from '@/lib/dashboard/types';

import { MetricCard } from '@/components/dashboard/metric-card';
import { SkeletonCard } from '@/components/dashboard/skeleton';
import { QuickActions } from '@/components/dashboard/quick-actions';
import { ExportReport } from '@/components/dashboard/export-report';
import { ConversationsChart } from '@/components/dashboard/conversations-chart';
import { PipelineDonut } from '@/components/dashboard/pipeline-donut';
import { ResponseTimeChart } from '@/components/dashboard/response-time-chart';
import { ActivityFeed } from '@/components/dashboard/activity-feed';

type RangeDays = 7 | 30 | 90;

const pageContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.04 } },
};

const sectionItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const { profile, refreshProfile } = useAuth();
  const router = useRouter();
  const [metrics, setMetrics] = useState<MetricsBundle | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);

  const [range, setRange] = useState<RangeDays>(30);
  // Keep a cache per range so switching tabs doesn't re-fetch what we
  // already have. Ranges the user hasn't opened yet stay null and
  // trigger a fetch on first view.
  const [series, setSeries] = useState<
    Record<RangeDays, ConversationsSeriesPoint[] | null>
  >({
    7: null,
    30: null,
    90: null,
  });
  const [seriesLoading, setSeriesLoading] = useState(true);

  const [pipeline, setPipeline] = useState<PipelineDonutData | null>(null);
  const [pipelineLoading, setPipelineLoading] = useState(true);

  const [responseTime, setResponseTime] = useState<ResponseTimeSummary | null>(
    null
  );
  const [responseTimeLoading, setResponseTimeLoading] = useState(true);

  const [activity, setActivity] = useState<ActivityItem[] | null>(null);
  const [activityLoading, setActivityLoading] = useState(true);

  const loadAll = useCallback(() => {
    const db = createClient();

    // Kick everything off in parallel. Each block has its own
    // setState + finally so a slow query doesn't hold up faster
    // sections — each widget shows its own skeleton independently.
    void loadMetrics(db)
      .then((m) => setMetrics(m))
      .catch((err) => console.error('[dashboard] metrics failed:', err))
      .finally(() => setMetricsLoading(false));

    void loadConversationsSeries(db, 30)
      .then((s) => setSeries((prev) => ({ ...prev, 30: s })))
      .catch((err) => console.error('[dashboard] series failed:', err))
      .finally(() => setSeriesLoading(false));

    void loadPipelineDonut(db)
      .then((p) => setPipeline(p))
      .catch((err) => console.error('[dashboard] pipeline failed:', err))
      .finally(() => setPipelineLoading(false));

    void loadResponseTime(db)
      .then((r) => setResponseTime(r))
      .catch((err) => console.error('[dashboard] response time failed:', err))
      .finally(() => setResponseTimeLoading(false));

    // Fetch up to 50 so the biggest page-size option in the feed
    // (50 rows) is already in memory — switching sizes then becomes
    // a pure client-side slice with no extra round trip.
    void loadActivity(db, 50)
      .then((a) => setActivity(a))
      .catch((err) => console.error('[dashboard] activity failed:', err))
      .finally(() => setActivityLoading(false));
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Range switch handler — kept in an event callback (not an effect)
  // so the setState calls stay out of the react-hooks/set-state-in-effect
  // rule's way. The cached bucket check means switching back to a
  // previously-viewed range is instant and doesn't re-fetch.
  const handleRangeChange = useCallback(
    (r: RangeDays) => {
      setRange(r);
      if (series[r] !== null) return;
      setSeriesLoading(true);
      const db = createClient();
      loadConversationsSeries(db, r)
        .then((s) => setSeries((prev) => ({ ...prev, [r]: s })))
        .catch((err) => console.error('[dashboard] series failed:', err))
        .finally(() => setSeriesLoading(false));
    },
    [series]
  );

  // Keep the credits-remaining badge fresh: credits are deducted server-side
  // as messages/broadcasts run, so re-sync the cached profile periodically.
  useEffect(() => {
    const interval = setInterval(() => {
      void refreshProfile();
    }, 30000);
    return () => clearInterval(interval);
  }, [refreshProfile]);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={pageContainer}
        initial="hidden"
        animate="show"
        className="space-y-3 sm:space-y-3.5"
      >
        {profile?.business?.status === 'trialing' && <WelcomeGuide />}

        {/* Header with Quick Actions & Credits */}
        <motion.div
          variants={sectionItem}
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 className="text-foreground text-xl sm:text-2xl font-bold tracking-tight">
              {greeting()}
              {profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}
            </h2>
            <p className="text-muted-foreground text-xs mt-0.5">
              Here&apos;s how {profile?.business?.name ?? 'your business'} is doing today.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            {profile?.business?.credits_remaining !== undefined && (
              <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Coins className="h-3.5 w-3.5" />
                <span>
                  {profile.business.credits_remaining.toLocaleString()} Credits
                </span>
              </div>
            )}
            <ExportReport businessName={profile?.business?.name} />
            <QuickActions />
          </div>
        </motion.div>

        <motion.div variants={sectionItem}>
          <SetupChecklist />
        </motion.div>

        {profile?.business?.status === 'trialing' && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs text-primary shadow-sm">
            <span>
              <span className="inline-flex items-center gap-1 font-semibold">
                <Clock className="h-3.5 w-3.5" />
                Trial Period —
              </span>{' '}
              Your business is on a free trial. Upgrade to unlock all features.
            </span>
            <button
              onClick={() => router.push('/settings?tab=billing')}
              className="shrink-0 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              View Plans
            </button>
          </div>
        )}

        {profile?.business?.status === 'canceled' && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-600 shadow-sm dark:text-red-400">
            <span>
              <span className="inline-flex items-center gap-1 font-semibold">
                <XCircle className="h-3.5 w-3.5" />
                Subscription Canceled —
              </span>{' '}
              Your subscription has been canceled. Some features may be unavailable.
            </span>
            <button
              onClick={() => router.push('/settings?tab=billing')}
              className="shrink-0 rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-red-700"
            >
              Reactivate
            </button>
          </div>
        )}

        {profile?.business?.status === 'past_due' && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-600 shadow-sm dark:text-amber-400">
            <span>
              <span className="inline-flex items-center gap-1 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5" />
                Payment Past Due —
              </span>{' '}
              Your payment is overdue. Please update your billing information.
            </span>
            <button
              onClick={() => router.push('/settings?tab=billing')}
              className="shrink-0 rounded-md bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
            >
              Update Billing
            </button>
          </div>
        )}

        {/* Metric cards */}
        <motion.div
          variants={sectionItem}
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 sm:gap-3"
        >
          {metricsLoading || !metrics ? (
            Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
          ) : (
            <>
              <MetricCard
                title="Active Conversations"
                value={metrics.activeConversations.current.toLocaleString()}
                icon={MessageSquare}
                tone="emerald"
                delta={{
                  sign: metrics.activeConversations.previous,
                  label: deltaLabel(
                    metrics.activeConversations.previous,
                    'new today vs yesterday'
                  ),
                }}
              />
              <MetricCard
                title="New Contacts Today"
                value={metrics.newContactsToday.current.toLocaleString()}
                icon={UserPlus}
                tone="sky"
                delta={{
                  sign:
                    metrics.newContactsToday.current -
                    metrics.newContactsToday.previous,
                  label: deltaLabel(
                    metrics.newContactsToday.current -
                      metrics.newContactsToday.previous,
                    'vs yesterday'
                  ),
                }}
              />
              <MetricCard
                title="Open Deals Value"
                value={formatCurrency(metrics.openDealsValue)}
                icon={DollarSign}
                tone="amber"
                subtitle={`${metrics.openDealsCount} open deal${metrics.openDealsCount === 1 ? '' : 's'}`}
              />
              <MetricCard
                title="Messages Sent Today"
                value={metrics.messagesSentToday.current.toLocaleString()}
                icon={Send}
                tone="violet"
                delta={{
                  sign:
                    metrics.messagesSentToday.current -
                    metrics.messagesSentToday.previous,
                  label: deltaLabel(
                    metrics.messagesSentToday.current -
                      metrics.messagesSentToday.previous,
                    'vs yesterday'
                  ),
                }}
              />
            </>
          )}
        </motion.div>

        {/* Row 1: Conversations (8 cols) + Pipeline Donut (4 cols) */}
        <motion.div
          variants={sectionItem}
          className="grid grid-cols-1 gap-3 lg:grid-cols-12"
        >
          <div className="h-full lg:col-span-8">
            <ConversationsChart
              series={series}
              loading={seriesLoading}
              range={range}
              onRangeChange={handleRangeChange}
            />
          </div>
          <div className="h-full lg:col-span-4">
            <PipelineDonut data={pipeline} loading={pipelineLoading} />
          </div>
        </motion.div>

        {/* Row 2: Response Time (6 cols) + Activity Feed (6 cols) */}
        <motion.div
          variants={sectionItem}
          className="grid grid-cols-1 gap-3 lg:grid-cols-12"
        >
          <div className="h-full lg:col-span-6">
            <ResponseTimeChart
              data={responseTime}
              loading={responseTimeLoading}
            />
          </div>
          <div className="h-full lg:col-span-6">
            <ActivityFeed items={activity} loading={activityLoading} />
          </div>
        </motion.div>
      </motion.div>
    </MotionConfig>
  );
}

// ------------------------------------------------------------

function formatCurrency(v: number): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(v);
}

function deltaLabel(delta: number, suffix: string): string {
  if (delta === 0) return `No change ${suffix}`;
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toLocaleString()} ${suffix}`;
}
