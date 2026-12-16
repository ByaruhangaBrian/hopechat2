import { google } from 'googleapis';
import crypto from 'crypto';
import { decrypt } from '@/lib/whatsapp/encryption';
import { supabaseAdmin } from '@/lib/automations/admin-client';
import { logHttpEvent } from '@/lib/logs/http-logs';
import { BusinessSpreadsheet } from '@/types';
import { describeMatch, findHeader, matchRows, type MatchType } from './sheet-match';

export interface GoogleSheetsConfig {
  spreadsheet_id: string;
  client_email?: string;
  private_key?: string;
  reference_column?: string;
  return_columns?: string;
  sheet_name?: string;
}

const TAG = '[google-sheets]';

// ------------------------------------------------------------
// Auth
// ------------------------------------------------------------

function normalizePemKey(raw: string): string {
  let key = raw.trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  key = key
    .replace(/^﻿/, '')
    .replace(/\\r\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
  key = key.replace(/(-----BEGIN [A-Z ]+-----)\s+/g, '$1\n');
  key = key.replace(/\s+(-----END [A-Z ]+-----)/g, '\n$1');
  return key;
}

/**
 * Normalizes and checks a key once per process. Never logs key material —
 * only whether it parsed.
 */
const validatedKeys = new Map<string, string>();
function validatePrivateKey(raw: string, source: string): string {
  const cached = validatedKeys.get(raw);
  if (cached) return cached;
  const normalized = normalizePemKey(raw);
  if (!normalized.includes('-----BEGIN PRIVATE KEY-----') || !normalized.includes('-----END PRIVATE KEY-----')) {
    console.error(`${TAG} key invalid (${source}): not a PEM private key`);
    throw new Error(`Invalid private key format from ${source}`);
  }
  try {
    crypto.createPrivateKey(normalized);
  } catch (err: any) {
    console.error(`${TAG} key invalid (${source}): ${err.code || 'parse error'}`);
    throw new Error(`Private key from ${source} is invalid`);
  }
  console.log(`${TAG} key OK (${source})`);
  validatedKeys.set(raw, normalized);
  return normalized;
}

/** JWT clients keep their access token between calls, so reuse them. */
const authClients = new Map<string, InstanceType<typeof google.auth.JWT>>();

async function loadCredentials(businessId: string): Promise<{ clientEmail: string; privateKey: string; config: GoogleSheetsConfig }> {
  const db = supabaseAdmin();
  const { data: integration, error: intErr } = await db
    .from('business_integrations')
    .select('config')
    .eq('business_id', businessId)
    .eq('type', 'google_sheets')
    .eq('is_enabled', true)
    .maybeSingle();
  if (intErr) console.error(`${TAG} business_integrations query error:`, intErr.message);

  let config = (integration?.config as unknown as GoogleSheetsConfig) || ({} as GoogleSheetsConfig);
  let keySource = config.private_key ? 'business' : 'env';

  if (!config.client_email || !config.private_key) {
    const { data: globalSettings, error: gsErr } = await db
      .from('system_settings')
      .select('value')
      .eq('id', 'integrations_global')
      .maybeSingle();
    if (gsErr) console.error(`${TAG} system_settings query error:`, gsErr.message);
    const globalSA = (globalSettings?.value as any)?.google_sheets?.default_service_account || {};
    if (!config.private_key && globalSA.private_key) keySource = 'global';
    config = {
      ...config,
      client_email: config.client_email || globalSA.client_email || process.env.GOOGLE_SHEETS_CLIENT_EMAIL,
      private_key: config.private_key || globalSA.private_key || process.env.GOOGLE_SHEETS_PRIVATE_KEY,
    };
  }

  if (!config.client_email || !config.private_key) {
    throw new Error('Google Sheets integration is not fully configured');
  }

  const isEncrypted = /^[0-9a-f]+:[0-9a-f]+:[0-9a-f]+$/i.test(config.private_key);
  let raw: string;
  try {
    raw = isEncrypted ? decrypt(config.private_key) : config.private_key;
  } catch {
    throw new Error('Failed to decrypt the Google Sheets private key');
  }

  let privateKey: string;
  try {
    privateKey = validatePrivateKey(raw, keySource);
  } catch (err) {
    const envKey = process.env.GOOGLE_SHEETS_PRIVATE_KEY;
    if (!envKey || envKey === config.private_key) throw err;
    privateKey = validatePrivateKey(envKey, 'env_fallback');
  }
  return { clientEmail: config.client_email, privateKey, config };
}

export async function getClient(businessId: string): Promise<{ sheets: any; config: GoogleSheetsConfig; clientEmail: string }> {
  const { clientEmail, privateKey, config } = await loadCredentials(businessId);
  const cacheKey = `${clientEmail}|${crypto.createHash('sha256').update(privateKey).digest('hex')}`;
  let auth = authClients.get(cacheKey);
  if (!auth) {
    auth = new google.auth.JWT({
      email: clientEmail,
      key: privateKey,
      scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
    });
    authClients.set(cacheKey, auth);
  }
  return { sheets: google.sheets({ version: 'v4', auth }), config, clientEmail };
}

// ------------------------------------------------------------
// Reading
// ------------------------------------------------------------

export type SheetErrorKind = 'not_shared' | 'tab_not_found' | 'unavailable';

/** Classifies a Google API error without exposing its text to customers. */
export function classifySheetError(err: any): SheetErrorKind {
  const status = Number(err?.code ?? err?.status ?? err?.response?.status);
  const msg = String(err?.message ?? '');
  if (status === 403 || status === 404) return 'not_shared';
  if (status === 400 && /unable to parse range/i.test(msg)) return 'tab_not_found';
  return 'unavailable';
}

export class SheetReadError extends Error {
  constructor(public kind: SheetErrorKind, cause: unknown) {
    super(`Google Sheets read failed (${kind}): ${String((cause as any)?.message ?? cause)}`);
    this.name = 'SheetReadError';
  }
}

/** A1 range for a whole tab; quoted so names with spaces work. */
function tabRange(tab: string): string {
  return `'${(tab || 'Sheet1').replace(/'/g, "''")}'`;
}

const TAB_CACHE_TTL_MS = 60_000;
const TAB_CACHE_MAX = 200;
const tabCache = new Map<string, { at: number; rows: unknown[][] }>();

/**
 * Reads every used row of a tab (no column or row cap). Results are cached
 * for 60 seconds per spreadsheet + tab so follow-up questions and bursts of
 * chats don't refetch the whole sheet. `fresh` skips the cache (setup checks).
 */
export async function readTab(sheets: any, spreadsheetId: string, tab: string, fresh = false): Promise<{ header: unknown[]; rows: unknown[][] }> {
  const key = `${spreadsheetId}|${tab}`;
  const hit = tabCache.get(key);
  let values: unknown[][];
  if (!fresh && hit && Date.now() - hit.at < TAB_CACHE_TTL_MS) {
    values = hit.rows;
  } else {
    try {
      const response = await sheets.spreadsheets.values.get({ spreadsheetId, range: tabRange(tab) });
      values = (response.data.values as unknown[][]) || [];
    } catch (err) {
      throw new SheetReadError(classifySheetError(err), err);
    }
    if (tabCache.size >= TAB_CACHE_MAX) tabCache.delete(tabCache.keys().next().value as string);
    tabCache.set(key, { at: Date.now(), rows: values });
  }
  return { header: values[0] || [], rows: values.slice(1) };
}

/** Tab titles and row counts, for the settings "Check sheet" button. */
export async function listTabs(sheets: any, spreadsheetId: string): Promise<{ title: string; tabs: Array<{ title: string; rowCount: number }> }> {
  try {
    const res = await sheets.spreadsheets.get({
      spreadsheetId,
      fields: 'properties.title,sheets.properties(title,gridProperties.rowCount)',
    });
    return {
      title: res.data.properties?.title || '',
      tabs: (res.data.sheets || []).map((s: any) => ({
        title: s.properties?.title || '',
        rowCount: s.properties?.gridProperties?.rowCount || 0,
      })),
    };
  } catch (err) {
    throw new SheetReadError(classifySheetError(err), err);
  }
}

// ------------------------------------------------------------
// Spreadsheet records
// ------------------------------------------------------------

export async function getBusinessSpreadsheets(businessId: string): Promise<BusinessSpreadsheet[]> {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from('business_spreadsheets')
    .select('*')
    .eq('business_id', businessId)
    .eq('is_enabled', true)
    .order('name');
  if (error) {
    console.error(`${TAG} getBusinessSpreadsheets error:`, error.message);
    return [];
  }
  return data || [];
}

/** The WhatsApp number of a contact, used for phone-checked sheets. */
export async function getContactPhone(contactId: string | null | undefined): Promise<string | null> {
  if (!contactId) return null;
  const { data } = await supabaseAdmin().from('contacts').select('phone').eq('id', contactId).maybeSingle();
  return (data?.phone as string) || null;
}

/**
 * Thrown by `lookupRow` when the business has no spreadsheet configured at all —
 * the only failure that happens before any Google Sheets call.
 */
export class SheetsNotConfiguredError extends Error {
  constructor(message = 'No spreadsheets configured for this business') {
    super(message);
    this.name = 'SheetsNotConfiguredError';
  }
}

interface SheetTarget {
  label: string;
  spreadsheetId: string;
  tab: string;
  referenceColumn: string | null;
  returnColumns: string | null;
  matchType: MatchType;
  phoneColumn: string | null;
}

function targetOf(s: BusinessSpreadsheet): SheetTarget {
  return {
    label: s.name,
    spreadsheetId: s.spreadsheet_id,
    tab: s.sheet_name || 'Sheet1',
    referenceColumn: s.reference_column || null,
    returnColumns: s.return_columns || null,
    matchType: s.match_type === 'contains' ? 'contains' : 'exact',
    phoneColumn: s.phone_column || null,
  };
}

/** What the AI is told when a sheet can't be read. Detail stays in the logs. */
function friendlyError(label: string, kind: SheetErrorKind): string {
  if (kind === 'not_shared') {
    return `[${label}] HopeChat can't open this spreadsheet right now (it may not be shared with HopeChat). Tell the customer the information is temporarily unavailable and a team member will follow up.`;
  }
  return `[${label}] The information is temporarily unavailable. Tell the customer to try again a little later.`;
}

/** Runs one sheet's lookup. `billable` is true only when data was read. */
export async function searchTarget(
  sheets: any,
  target: SheetTarget,
  query: string,
  senderPhone: string | null,
  businessId?: string,
): Promise<{ text: string; billable: boolean; found: boolean }> {
  try {
    const { header, rows } = await readTab(sheets, target.spreadsheetId, target.tab);
    if (header.length === 0) return { text: `[${target.label}] Spreadsheet is empty.`, billable: true, found: false };
    const result = matchRows(header, rows, {
      query,
      referenceColumn: target.referenceColumn,
      matchType: target.matchType,
      phoneColumn: target.phoneColumn,
      senderPhone,
    });
    if (result.status === 'missing_column') {
      console.error(`${TAG} "${target.label}": column "${result.column}" not found in tab "${target.tab}"`);
    }
    void logHttpEvent({
      businessId,
      direction: 'system',
      service: 'google-sheets',
      endpoint: 'searchTarget',
      payload: { spreadsheet: target.label, tab: target.tab, status: result.status, matchType: target.matchType, phoneChecked: !!target.phoneColumn, rows: rows.length },
      note: `${result.status} in "${target.label}"`,
    });
    return {
      text: describeMatch(target.label, query, header, result, target.returnColumns),
      billable: true,
      found: result.status === 'ok',
    };
  } catch (err: any) {
    const kind: SheetErrorKind = err instanceof SheetReadError ? err.kind : 'unavailable';
    console.error(`${TAG} "${target.label}" read failed (${kind}):`, err?.message);
    return { text: friendlyError(target.label, kind), billable: false, found: false };
  }
}

/**
 * AI tool: search one named spreadsheet, or all of them. `billable` is true
 * when at least one sheet was actually read, so failed reads aren't charged.
 */
export async function searchSheets(
  businessId: string,
  query: string,
  spreadsheetName?: string,
  senderPhone?: string | null,
): Promise<{ text: string; billable: boolean }> {
  try {
    const spreadsheets = await getBusinessSpreadsheets(businessId);
    let targets: SheetTarget[];

    if (spreadsheets.length === 0) {
      // Legacy single-sheet config on the integration row.
      const { data: integration } = await supabaseAdmin()
        .from('business_integrations')
        .select('config')
        .eq('business_id', businessId)
        .eq('type', 'google_sheets')
        .eq('is_enabled', true)
        .maybeSingle();
      const cfg = (integration?.config as any) || {};
      if (!cfg.spreadsheet_id) {
        return { text: 'No spreadsheets are configured. Tell the customer this information is not available here.', billable: false };
      }
      targets = [{
        label: cfg.sheet_name || 'Spreadsheet',
        spreadsheetId: cfg.spreadsheet_id,
        tab: cfg.sheet_name || 'Sheet1',
        referenceColumn: cfg.reference_column || null,
        returnColumns: cfg.return_columns || null,
        matchType: 'contains',
        phoneColumn: null,
      }];
    } else if (spreadsheetName) {
      const sheet = spreadsheets.find((s) => s.name.toLowerCase() === spreadsheetName.trim().toLowerCase());
      if (!sheet) {
        return { text: `Spreadsheet "${spreadsheetName}" not found. Available: ${spreadsheets.map((s) => s.name).join(', ')}`, billable: false };
      }
      targets = [targetOf(sheet)];
    } else {
      targets = spreadsheets.map(targetOf);
    }

    const { sheets } = await getClient(businessId);
    const results = await Promise.all(targets.map((t) => searchTarget(sheets, t, query, senderPhone ?? null, businessId)));
    const billable = results.some((r) => r.billable);
    if (targets.length > 1) {
      const found = results.filter((r) => r.found);
      if (found.length > 0) return { text: found.map((r) => r.text).join('\n\n=====\n\n'), billable };
    }
    return { text: results.map((r) => r.text).join('\n\n'), billable };
  } catch (err: any) {
    console.error(`${TAG} searchSheets failed:`, err?.message);
    return { text: 'The information is temporarily unavailable. Tell the customer to try again a little later.', billable: false };
  }
}

/**
 * Automation step: find one row by exact value in a column. Uses the same
 * reader and matching rules as the AI. When the target matches a saved
 * spreadsheet with a phone column, only the sender's own row is returned.
 * Returns null when no row matches; throws when the sheet can't be read.
 */
export async function lookupRow(
  businessId: string,
  sheetName: string,
  searchColumn: string,
  searchValue: string,
  spreadsheetId?: string,
  senderPhone?: string | null,
): Promise<Record<string, string> | null> {
  const spreadsheets = await getBusinessSpreadsheets(businessId);
  let targetId = spreadsheetId;
  if (!targetId) {
    if (spreadsheets.length > 0) {
      targetId = spreadsheets[0].spreadsheet_id;
    } else {
      const { data: integration } = await supabaseAdmin()
        .from('business_integrations')
        .select('config')
        .eq('business_id', businessId)
        .eq('type', 'google_sheets')
        .eq('is_enabled', true)
        .maybeSingle();
      const cfg = (integration?.config as any) || {};
      if (!cfg.spreadsheet_id) throw new SheetsNotConfiguredError();
      targetId = cfg.spreadsheet_id as string;
    }
  }
  const saved = spreadsheets.find(
    (s) => s.spreadsheet_id === targetId && (s.sheet_name || 'Sheet1').toLowerCase() === (sheetName || 'Sheet1').toLowerCase(),
  );

  const { sheets } = await getClient(businessId);
  const { header, rows } = await readTab(sheets, targetId!, sheetName);
  if (header.length === 0) return null;
  if (findHeader(header, searchColumn) === -1) {
    throw new Error(`Column "${searchColumn}" not found in sheet "${sheetName}"`);
  }
  const result = matchRows(header, rows, {
    query: searchValue,
    referenceColumn: searchColumn,
    matchType: 'exact',
    phoneColumn: saved?.phone_column || null,
    senderPhone,
    limit: 1,
  });
  if (result.status === 'missing_column') throw new Error(`Column "${result.column}" not found in sheet "${sheetName}"`);
  if (result.status !== 'ok') return null;
  const row: Record<string, string> = {};
  header.forEach((h, i) => {
    const name = String(h ?? '').trim();
    if (name) row[name] = String(result.rows[0][i] ?? '');
  });
  return row;
}
