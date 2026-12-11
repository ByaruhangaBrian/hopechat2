-- 071_admin_business_activity.sql
-- Per-business activity summary for the super-admin health score.
--
-- Design constraint: scripts/run-migrations.mjs splits statement-by-statement
-- on semicolons. This file contains NO $$ blocks and no semicolons inside string
-- literals or comments, so the function body is a single quoted SELECT.
--
-- SECURITY INVOKER plus an explicit is_superadmin() check: row level security
-- still applies, and anyone else gets zero rows.

CREATE OR REPLACE FUNCTION public.admin_business_activity()
RETURNS TABLE (
  business_id UUID,
  active_conversations_14d BIGINT,
  last_activity_at TIMESTAMPTZ,
  whatsapp_connected BOOLEAN
)
LANGUAGE sql
STABLE
AS '
  SELECT b.id,
         (SELECT count(*) FROM public.conversations c
           WHERE c.business_id = b.id
             AND c.last_message_at >= NOW() - interval ''14 days''),
         (SELECT max(c.last_message_at) FROM public.conversations c
           WHERE c.business_id = b.id),
         EXISTS (SELECT 1 FROM public.whatsapp_config w
                  WHERE w.business_id = b.id AND w.status = ''connected'')
  FROM public.businesses b
  WHERE coalesce(public.is_superadmin(), false)
';

GRANT EXECUTE ON FUNCTION public.admin_business_activity() TO authenticated;

CREATE INDEX IF NOT EXISTS idx_conversations_business_last_message
  ON public.conversations(business_id, last_message_at DESC);
