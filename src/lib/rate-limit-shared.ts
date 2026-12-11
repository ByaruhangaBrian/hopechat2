import { supabaseAdmin } from "@/lib/automations/admin-client";
import { checkRateLimit, type RateLimitOptions, type RateLimitResult } from "@/lib/rate-limit";

// Roughly 1 call in 500 also clears counters older than a day, so the
// table stays small without a separate cron job.
const CLEANUP_ONE_IN = 500;

/**
 * Rate limiter shared by every server instance (counters in Postgres,
 * see migration 070). Falls back to the per-instance in-memory limiter if
 * the database call fails, so an outage never blocks real users and the
 * limit still holds per instance.
 */
export async function checkRateLimitShared(key: string, opts: RateLimitOptions): Promise<RateLimitResult> {
  if (Math.random() * CLEANUP_ONE_IN < 1) {
    void supabaseAdmin()
      .from("rate_limits")
      .delete()
      .lt("window_start", new Date(Date.now() - 86_400_000).toISOString())
      .then(() => undefined, () => undefined);
  }
  try {
    const { data, error } = await supabaseAdmin().rpc("rate_limit_hit", {
      p_key: key,
      p_window_seconds: Math.ceil(opts.windowMs / 1000),
    });
    const row = Array.isArray(data) ? (data[0] as { hits: number; window_start: string } | undefined) : undefined;
    if (error || !row) throw error ?? new Error("empty rate limit result");
    const reset = new Date(row.window_start).getTime() + opts.windowMs;
    return {
      success: row.hits <= opts.limit,
      remaining: Math.max(0, opts.limit - row.hits),
      reset,
      limit: opts.limit,
    };
  } catch {
    return checkRateLimit(key, opts);
  }
}

/** Best-effort client IP behind Vercel's proxy. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}
