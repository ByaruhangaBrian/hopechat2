-- 068_push_subscriptions.sql
-- Web push subscriptions, one row per browser or installed app per user.
--
-- Design constraint: scripts/run-migrations.mjs splits statement-by-statement
-- on semicolons. This file contains NO $$ blocks and no semicolons inside string
-- literals or comments.
--
-- mode = 'needs_human': push only when a chat needs a person (AI off for the
--                       chat, human takeover, paused, or AI handoff)
-- mode = 'all':         push for every new customer message
-- show_preview:         include the message text (false shows "New message")

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'needs_human' CHECK (mode IN ('needs_human', 'all')),
  show_preview BOOLEAN NOT NULL DEFAULT TRUE,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_success_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_business
  ON public.push_subscriptions(business_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
  ON public.push_subscriptions(user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Service role full access on push subscriptions" ON public.push_subscriptions;

-- Users can see and remove only their own devices. Writes go through the
-- API route with the service role so an endpoint can move between accounts
-- on a shared device.
CREATE POLICY "Users manage own push subscriptions" ON public.push_subscriptions
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Service role full access on push subscriptions" ON public.push_subscriptions
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);
