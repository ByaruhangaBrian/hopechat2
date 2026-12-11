-- 069_daily_activity_report.sql
-- Per-day activity counts for the dashboard report export (CSV).
--
-- Design constraint: scripts/run-migrations.mjs splits statement-by-statement
-- on semicolons. This file contains NO $$ blocks and no semicolons inside string
-- literals or comments, so the function body is a single quoted SELECT.
--
-- SECURITY INVOKER (the default): row level security applies, so each tenant
-- only ever counts its own conversations, messages and contacts.
-- p_tz lets the browser pass its own time zone so "a day" matches the user.

CREATE OR REPLACE FUNCTION public.daily_activity_report(p_from DATE, p_to DATE, p_tz TEXT DEFAULT 'Africa/Kampala')
RETURNS TABLE (
  day DATE,
  new_conversations BIGINT,
  messages_in BIGINT,
  messages_out BIGINT,
  ai_replies BIGINT,
  new_contacts BIGINT
)
LANGUAGE sql
STABLE
AS '
  WITH bounds AS (
    SELECT (p_from::timestamp AT TIME ZONE p_tz) AS start_at,
           ((p_to + 1)::timestamp AT TIME ZONE p_tz) AS end_at
  ),
  days AS (
    SELECT generate_series(p_from, p_to, interval ''1 day'')::date AS day
  ),
  conv AS (
    SELECT (c.created_at AT TIME ZONE p_tz)::date AS day, count(*) AS n
    FROM public.conversations c, bounds b
    WHERE c.created_at >= b.start_at AND c.created_at < b.end_at
    GROUP BY 1
  ),
  msg AS (
    SELECT (m.created_at AT TIME ZONE p_tz)::date AS day,
           count(*) FILTER (WHERE m.sender_type = ''customer'') AS n_in,
           count(*) FILTER (WHERE m.sender_type <> ''customer'') AS n_out,
           count(*) FILTER (WHERE m.is_ai_response IS TRUE) AS n_ai
    FROM public.messages m, bounds b
    WHERE m.created_at >= b.start_at AND m.created_at < b.end_at
    GROUP BY 1
  ),
  ct AS (
    SELECT (k.created_at AT TIME ZONE p_tz)::date AS day, count(*) AS n
    FROM public.contacts k, bounds b
    WHERE k.created_at >= b.start_at AND k.created_at < b.end_at
    GROUP BY 1
  )
  SELECT days.day,
         coalesce(conv.n, 0),
         coalesce(msg.n_in, 0),
         coalesce(msg.n_out, 0),
         coalesce(msg.n_ai, 0),
         coalesce(ct.n, 0)
  FROM days
  LEFT JOIN conv ON conv.day = days.day
  LEFT JOIN msg ON msg.day = days.day
  LEFT JOIN ct ON ct.day = days.day
  ORDER BY days.day
';

GRANT EXECUTE ON FUNCTION public.daily_activity_report(DATE, DATE, TEXT) TO authenticated;
