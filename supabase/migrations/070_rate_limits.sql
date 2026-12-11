-- 070_rate_limits.sql
-- Shared fixed-window rate limiter. The in-memory limiter in
-- src/lib/rate-limit.ts is per server instance, and Vercel runs many, so
-- counters live here instead. Called only by the server (service role).
--
-- Design constraint: scripts/run-migrations.mjs splits statement-by-statement
-- on semicolons. This file contains NO $$ blocks and no semicolons inside string
-- literals or comments, so the function body is one quoted statement.

CREATE TABLE IF NOT EXISTS public.rate_limits (
  key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_window_start ON public.rate_limits(window_start);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on rate limits" ON public.rate_limits;

CREATE POLICY "Service role full access on rate limits" ON public.rate_limits
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

-- Count one hit for p_key and return the running count plus when the
-- window started. A window older than p_window_seconds restarts at 1.
CREATE OR REPLACE FUNCTION public.rate_limit_hit(p_key TEXT, p_window_seconds INTEGER)
RETURNS TABLE (hits INTEGER, window_start TIMESTAMPTZ)
LANGUAGE sql
VOLATILE
AS '
  INSERT INTO public.rate_limits AS r (key, window_start, count)
  VALUES (p_key, NOW(), 1)
  ON CONFLICT (key) DO UPDATE SET
    count = CASE WHEN r.window_start <= NOW() - make_interval(secs => p_window_seconds) THEN 1 ELSE r.count + 1 END,
    window_start = CASE WHEN r.window_start <= NOW() - make_interval(secs => p_window_seconds) THEN NOW() ELSE r.window_start END
  RETURNING r.count, r.window_start
';

REVOKE ALL ON FUNCTION public.rate_limit_hit(TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rate_limit_hit(TEXT, INTEGER) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rate_limit_hit(TEXT, INTEGER) TO service_role;
