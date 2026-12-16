import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/automations/admin-client';
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { getClient, listTabs, readTab, SheetReadError } from '@/lib/integrations/google-sheets';
import { describeMatch, matchRows, rowsToRecords } from '@/lib/integrations/sheet-match';

/**
 * Settings "Check sheet" and "Try it". Free (no credits): it's the owner
 * setting up, not a customer lookup. Returns the tabs, the chosen tab's
 * headers and a short sample, and — with `test_value` — exactly what the AI
 * would receive for that value, using the same matching rules.
 */

function extractSpreadsheetId(val: string): string {
  const match = val.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : val.trim();
}

async function botEmail(): Promise<string> {
  const { data } = await supabaseAdmin().from('system_settings').select('value').eq('id', 'integrations_global').maybeSingle();
  return (data?.value as any)?.google_sheets?.default_service_account?.client_email || process.env.GOOGLE_SHEETS_CLIENT_EMAIL || '';
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const limit = checkRateLimit(`sheet-inspect:${user.id}`, RATE_LIMITS.sheetInspect);
  if (!limit.success) return rateLimitResponse(limit);

  const { data: profile } = await supabase.from('profiles').select('business_id').eq('user_id', user.id).maybeSingle();
  if (!profile?.business_id) return NextResponse.json({ error: 'Business not found' }, { status: 404 });
  const businessId = profile.business_id as string;

  const body = await req.json().catch(() => ({}));
  const spreadsheetId = extractSpreadsheetId(String(body.spreadsheet_id || ''));
  if (!spreadsheetId) return NextResponse.json({ error: 'Paste the Google Sheet link first' }, { status: 400 });

  let client: Awaited<ReturnType<typeof getClient>>;
  try {
    client = await getClient(businessId);
  } catch {
    return NextResponse.json({ ok: false, reason: 'not_configured' });
  }

  // Record the check result on a saved sheet (best effort; needs migration 073).
  const record = async (ok: boolean) => {
    if (!body.id) return;
    await supabase
      .from('business_spreadsheets')
      .update({ last_checked_at: new Date().toISOString(), last_check_ok: ok })
      .eq('id', body.id)
      .eq('business_id', businessId)
      .then(() => undefined, () => undefined);
  };

  let meta: Awaited<ReturnType<typeof listTabs>>;
  try {
    meta = await listTabs(client.sheets, spreadsheetId);
  } catch (err) {
    await record(false);
    const kind = err instanceof SheetReadError ? err.kind : 'unavailable';
    return NextResponse.json({ ok: false, reason: kind === 'tab_not_found' ? 'unavailable' : kind, bot_email: client.clientEmail || (await botEmail()) });
  }

  const tabs = meta.tabs.map((t) => t.title).filter(Boolean);
  const wanted = String(body.tab || '').trim();
  const tab = tabs.find((t) => t.toLowerCase() === wanted.toLowerCase()) || tabs[0];
  if (!tab) return NextResponse.json({ ok: false, reason: 'unavailable' });

  let header: unknown[];
  let rows: unknown[][];
  try {
    ({ header, rows } = await readTab(client.sheets, spreadsheetId, tab, true));
  } catch (err) {
    await record(false);
    const kind = err instanceof SheetReadError ? err.kind : 'unavailable';
    return NextResponse.json({ ok: false, reason: kind, bot_email: client.clientEmail });
  }

  // Keep each header's column index: blank header cells are skipped.
  const cols = header.map((h, i) => ({ name: String(h ?? '').trim(), i })).filter((c) => c.name);
  const headers = cols.map((c) => c.name);
  await record(headers.length > 0);

  let test: { status: string; text: string; records: Record<string, string>[] } | undefined;
  const testValue = String(body.test_value || '').trim();
  if (testValue) {
    const result = matchRows(header, rows, {
      query: testValue,
      referenceColumn: body.reference_column || null,
      matchType: body.match_type === 'contains' ? 'contains' : 'exact',
      phoneColumn: body.phone_column || null,
      senderPhone: body.test_phone || null,
    });
    test = {
      status: result.status,
      text: describeMatch(meta.title || 'Spreadsheet', testValue, header, result, body.return_columns || null),
      records: result.status === 'ok' ? rowsToRecords(header, result.rows, body.return_columns || null) : [],
    };
  }

  return NextResponse.json({
    ok: true,
    title: meta.title,
    tabs,
    tab,
    headers,
    row_count: rows.length,
    sample: rows.slice(0, 3).map((r) => cols.map((c) => String(r[c.i] ?? ''))),
    bot_email: client.clientEmail,
    test,
  });
}
