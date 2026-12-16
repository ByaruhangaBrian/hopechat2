'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertCircle, CheckCircle2, Copy, Loader2, Search, ShieldCheck } from 'lucide-react';
import { BusinessSpreadsheet } from '@/types';
import { cn } from '@/lib/utils';

type MatchType = 'exact' | 'contains';

interface CheckResult {
  ok: boolean;
  reason?: 'not_shared' | 'tab_not_found' | 'unavailable' | 'not_configured';
  title?: string;
  tabs?: string[];
  tab?: string;
  headers?: string[];
  row_count?: number;
  sample?: string[][];
  bot_email?: string;
}

interface TestResult {
  status: string;
  text: string;
  records: Record<string, string>[];
}

const splitCols = (v: string) => v.split(',').map((c) => c.trim()).filter(Boolean);
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function extractSpreadsheetId(val: string): string {
  const match = val.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : val.trim();
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
        active
          ? 'bg-[oklch(0.5_0.15_170)] text-white border-transparent'
          : 'bg-background text-foreground border-border hover:border-[oklch(0.5_0.15_170)]/50',
      )}
    >
      {children}
    </button>
  );
}

/**
 * Add/edit one spreadsheet. "Check sheet" reads the real tabs and headers so
 * the owner picks columns instead of typing them, and "Try it" shows exactly
 * what the AI would get for a value — both free.
 */
export function SpreadsheetForm({
  initial,
  globalBotEmail,
  onCancel,
  onSaved,
}: {
  initial: BusinessSpreadsheet | null;
  globalBotEmail?: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [link, setLink] = useState(initial?.spreadsheet_id || '');
  const [tab, setTab] = useState(initial?.sheet_name || '');
  const [referenceColumn, setReferenceColumn] = useState(initial?.reference_column || '');
  const [returnColumns, setReturnColumns] = useState<string[]>(splitCols(initial?.return_columns || ''));
  const [phoneColumn, setPhoneColumn] = useState(initial?.phone_column || '');
  const [matchType, setMatchType] = useState<MatchType>(initial ? (initial.match_type === 'contains' ? 'contains' : 'exact') : 'exact');

  const [check, setCheck] = useState<CheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [testValue, setTestValue] = useState('');
  const [testPhone, setTestPhone] = useState('');
  const [test, setTest] = useState<TestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);

  const headers = check?.ok ? check.headers || [] : [];
  const botEmail = check?.bot_email || globalBotEmail || '';

  const inspect = useCallback(
    async (opts: { tab?: string; testValue?: string } = {}) => {
      const res = await fetch('/api/integrations/google-sheets/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: initial?.id,
          spreadsheet_id: link,
          tab: opts.tab ?? tab,
          test_value: opts.testValue,
          test_phone: testPhone || undefined,
          reference_column: referenceColumn || undefined,
          phone_column: phoneColumn || undefined,
          match_type: matchType,
          return_columns: returnColumns.join(', ') || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || (res.status === 429 ? 'Too many checks. Wait a minute.' : 'Check failed'));
      return data as CheckResult & { test?: TestResult };
    },
    [initial?.id, link, tab, testPhone, referenceColumn, phoneColumn, matchType, returnColumns],
  );

  const runCheck = async (nextTab?: string) => {
    if (!extractSpreadsheetId(link)) {
      toast.error('Paste the Google Sheet link first');
      return;
    }
    setChecking(true);
    setTest(null);
    try {
      const data = await inspect({ tab: nextTab });
      setCheck(data);
      if (data.ok) {
        setTab(data.tab || '');
        if (!name.trim()) setName(data.tab && data.tab !== 'Sheet1' ? data.tab : data.title || '');
        const hs = data.headers || [];
        // Drop picks that aren't columns of this tab.
        setReferenceColumn((c) => hs.find((h) => same(h, c)) || '');
        setPhoneColumn((c) => hs.find((h) => same(h, c)) || '');
        setReturnColumns((cs) => cs.map((c) => hs.find((h) => same(h, c))).filter((c): c is string => !!c));
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setChecking(false);
    }
  };

  // Editing an existing sheet: check it straight away.
  useEffect(() => {
    if (initial?.spreadsheet_id) void runCheck(initial.sheet_name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runTest = async () => {
    if (!testValue.trim()) return;
    if (!referenceColumn) {
      toast.error('Pick the column customers search by first');
      return;
    }
    setTesting(true);
    try {
      const data = await inspect({ testValue: testValue.trim() });
      setTest(data.test || null);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setTesting(false);
    }
  };

  const save = async () => {
    const spreadsheetId = extractSpreadsheetId(link);
    if (!name.trim()) return toast.error('Give the spreadsheet a name');
    if (!spreadsheetId) return toast.error('Paste the Google Sheet link');
    if (!referenceColumn.trim()) return toast.error('Pick the column customers search by');
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        spreadsheet_id: spreadsheetId,
        sheet_name: tab.trim() || 'Sheet1',
        reference_column: referenceColumn.trim(),
        return_columns: returnColumns.join(', ') || null,
        match_type: matchType,
        phone_column: phoneColumn.trim() || null,
      };
      const res = await fetch('/api/integrations/google-sheets/spreadsheets', {
        method: initial ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(initial ? { id: initial.id, ...payload } : payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Save failed');
      }
      toast.success(initial ? 'Spreadsheet updated' : 'Spreadsheet added');
      onSaved();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleReturn = (h: string) =>
    setReturnColumns((cs) => (cs.some((c) => same(c, h)) ? cs.filter((c) => !same(c, h)) : [...cs, h]));

  return (
    <div className="border border-border rounded-xl p-5 space-y-5 bg-muted/20">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-foreground">{initial ? 'Edit spreadsheet' : 'Add a spreadsheet'}</h4>
        <Button variant="ghost" size="sm" onClick={onCancel} className="text-muted-foreground">Cancel</Button>
      </div>

      {/* Step 1: link + check */}
      <div className="space-y-2">
        <Label className="text-muted-foreground">1. Google Sheet link <span className="text-red-400">*</span></Label>
        <div className="flex gap-2">
          <Input
            value={link}
            onChange={(e) => { setLink(e.target.value); setCheck(null); }}
            placeholder="https://docs.google.com/spreadsheets/d/…"
            className="bg-muted border-border text-foreground"
          />
          <Button onClick={() => runCheck()} disabled={checking || !link.trim()} className="shrink-0 gap-1.5">
            {checking ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            Check sheet
          </Button>
        </div>

        {check?.ok && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="size-4 shrink-0" />
            Connected to <strong>{check.title || 'spreadsheet'}</strong>: {check.row_count} row{check.row_count === 1 ? '' : 's'} in “{check.tab}”.
          </div>
        )}
        {check && !check.ok && (
          <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertCircle className="size-4 shrink-0" />
              {check.reason === 'not_shared' && 'HopeChat can’t open this sheet yet.'}
              {check.reason === 'not_configured' && 'Google Sheets isn’t connected for your account yet.'}
              {(check.reason === 'unavailable' || check.reason === 'tab_not_found') && 'Google Sheets didn’t respond. Try again in a moment.'}
            </p>
            {check.reason === 'not_shared' && botEmail && (
              <p className="flex flex-wrap items-center gap-1.5">
                In Google Sheets click <strong>Share</strong> and add this email as <strong>Viewer</strong>:
                <code className="bg-background/60 px-1.5 py-0.5 rounded font-mono">{botEmail}</code>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 underline"
                  onClick={() => { navigator.clipboard.writeText(botEmail); toast.success('Copied'); }}
                >
                  <Copy className="size-3" /> Copy
                </button>
                then press Check sheet again.
              </p>
            )}
          </div>
        )}
      </div>

      {check?.ok && (
        <>
          {(check.tabs?.length || 0) > 1 && (
            <div className="space-y-2">
              <Label className="text-muted-foreground">Tab</Label>
              <div className="flex flex-wrap gap-1.5">
                {check.tabs!.map((t) => (
                  <Chip key={t} active={t === tab} onClick={() => { if (t !== tab) void runCheck(t); }}>{t}</Chip>
                ))}
              </div>
            </div>
          )}

          {headers.length === 0 ? (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              This tab has no header row. Put column names (e.g. Order ID, Status) in row 1, then check again.
            </p>
          ) : (
            <>
              <div className="space-y-2">
                <Label className="text-muted-foreground">2. Customers search by <span className="text-red-400">*</span></Label>
                <div className="flex flex-wrap gap-1.5">
                  {headers.map((h) => (
                    <Chip key={h} active={same(h, referenceColumn)} onClick={() => setReferenceColumn(h)}>{h}</Chip>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground/70">The AI asks the customer for this, e.g. their Order ID or Student ID.</p>
              </div>

              <div className="space-y-2">
                <Label className="text-muted-foreground">3. Columns the AI may share</Label>
                <div className="flex flex-wrap gap-1.5">
                  {headers.map((h) => (
                    <Chip key={h} active={returnColumns.some((c) => same(c, h))} onClick={() => toggleReturn(h)}>{h}</Chip>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground/70">
                  {returnColumns.length === 0 ? 'None picked: the AI may share every column.' : `Only these ${returnColumns.length} column(s) are shared.`}
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-muted-foreground flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-emerald-500" /> 4. Only show customers their own row <span className="text-muted-foreground/50">(recommended for private data)</span>
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  <Chip active={!phoneColumn} onClick={() => setPhoneColumn('')}>Off</Chip>
                  {headers.map((h) => (
                    <Chip key={h} active={same(h, phoneColumn)} onClick={() => setPhoneColumn(h)}>{h}</Chip>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground/70">
                  {phoneColumn
                    ? `A row is shared only when its “${phoneColumn}” matches the WhatsApp number asking (0772…, +256 772… and 256772… all count).`
                    : 'Pick the column with each customer’s phone (e.g. Parent Phone) so results, balances or orders only go to the right person.'}
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-muted-foreground">5. How values must match</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {([
                    ['exact', 'Exact', 'IDs, phone numbers, order numbers. “1002” finds only 1002.'],
                    ['contains', 'Partial', 'Product names and catalogues. “rice” finds “Rice 5kg”.'],
                  ] as const).map(([value, title, hint]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setMatchType(value)}
                      className={cn(
                        'text-left rounded-xl border p-3 transition-colors',
                        matchType === value ? 'border-[oklch(0.5_0.15_170)] bg-[oklch(0.5_0.15_170)]/5' : 'border-border hover:border-[oklch(0.5_0.15_170)]/40',
                      )}
                    >
                      <p className="text-sm font-semibold text-foreground">{title}</p>
                      <p className="text-[11px] text-muted-foreground">{hint}</p>
                    </button>
                  ))}
                </div>
                {matchType === 'contains' && !phoneColumn && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    With partial matching, a customer can see any row that contains what they type (at least 3 characters). Don’t use it for private data.
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Name <span className="text-red-400">*</span></Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Exam results, Orders, Price list" className="bg-muted border-border text-foreground" />
                </div>
                <div className="space-y-2">
                  <Label className="text-muted-foreground">What’s in it <span className="text-muted-foreground/50">(helps the AI)</span></Label>
                  <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Term 3 results for S1–S6" className="bg-muted border-border text-foreground" />
                </div>
              </div>

              {/* Try it */}
              <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                <p className="text-xs font-semibold text-foreground">Try it: see what the AI would get (free)</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={testValue}
                    onChange={(e) => setTestValue(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') void runTest(); }}
                    placeholder={referenceColumn ? `A ${referenceColumn} to look up` : 'Pick a search column first'}
                    className="bg-muted border-border text-foreground"
                  />
                  {phoneColumn && (
                    <Input
                      value={testPhone}
                      onChange={(e) => setTestPhone(e.target.value)}
                      placeholder="Customer's WhatsApp number"
                      className="bg-muted border-border text-foreground sm:max-w-52"
                    />
                  )}
                  <Button variant="outline" onClick={runTest} disabled={testing || !testValue.trim()} className="shrink-0">
                    {testing ? <Loader2 className="size-4 animate-spin" /> : 'Look up'}
                  </Button>
                </div>
                {test && (
                  test.records.length > 0 ? (
                    <div className="space-y-1.5">
                      {test.records.map((rec, i) => (
                        <div key={i} className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-2 text-xs grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                          {Object.entries(rec).map(([k, v]) => (
                            <div key={k} className="contents">
                              <span className="text-muted-foreground">{k}</span>
                              <span className="font-medium text-foreground break-words">{v || '—'}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                      {test.text.includes('more matches') && (
                        <p className="text-[11px] text-muted-foreground">More rows matched. The AI will ask the customer for more detail.</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {test.status === 'no_match' && (phoneColumn ? 'Nothing found for that value with that phone number. The customer would be told no record is linked to their number.' : 'No row matches that value.')}
                      {test.status === 'query_too_short' && 'Too short: partial matching needs at least 3 characters.'}
                      {test.status === 'no_sender_phone' && 'Add a WhatsApp number to test a phone-checked sheet.'}
                      {test.status === 'missing_column' && 'A chosen column is no longer in the sheet. Check the sheet again.'}
                    </p>
                  )
                )}
              </div>
            </>
          )}
        </>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button onClick={save} disabled={saving || !check?.ok || headers.length === 0}>
          {saving ? 'Saving…' : initial ? 'Save changes' : 'Add spreadsheet'}
        </Button>
      </div>
      {!check?.ok && (
        <p className="text-[10px] text-muted-foreground/70 text-right">Check the sheet first so HopeChat can confirm it can read it.</p>
      )}
    </div>
  );
}
