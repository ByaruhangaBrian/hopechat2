/**
 * Pure matching rules for Google Sheets lookups, shared by the AI tool
 * (`searchSheets`), the "Lookup Spreadsheet" automation step (`lookupRow`)
 * and the settings "Try it" box, so all three always agree.
 *
 * Privacy defaults:
 * - "exact" matching: a customer typing "1" no longer gets every row whose
 *   ID merely contains a 1.
 * - "contains" (for catalogues like product names) needs at least
 *   CONTAINS_MIN_CHARS characters.
 * - When a phone column is set, only rows whose phone matches the WhatsApp
 *   number asking are ever considered.
 */

export type MatchType = 'exact' | 'contains'

export const CONTAINS_MIN_CHARS = 3
export const EXACT_RESULT_LIMIT = 3
export const CONTAINS_RESULT_LIMIT = 5

/** Trim, collapse spaces, lowercase, and drop a trailing ".0" on numbers. */
export function normalizeCell(value: unknown): string {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
  return /^-?\d+\.0+$/.test(s) ? s.replace(/\.0+$/, '') : s
}

/**
 * Digits only, compared on the last 9 digits so 0772 123456,
 * +256 772 123456 and 256772123456 are all the same number.
 */
export function normalizePhone(value: unknown): string {
  const digits = String(value ?? '').replace(/\D/g, '')
  return digits.length > 9 ? digits.slice(-9) : digits
}

export function phonesMatch(a: unknown, b: unknown): boolean {
  const x = normalizePhone(a)
  const y = normalizePhone(b)
  return x.length >= 9 && x === y
}

/** Case- and space-insensitive header lookup. -1 when missing. */
export function findHeader(headers: unknown[], name: string | null | undefined): number {
  const want = normalizeCell(name)
  if (!want) return -1
  return headers.findIndex((h) => normalizeCell(h) === want)
}

export interface MatchOptions {
  query: string
  /** Column to search. Empty means search every cell. */
  referenceColumn?: string | null
  matchType?: MatchType
  /** When set, only rows whose phone in this column matches senderPhone count. */
  phoneColumn?: string | null
  senderPhone?: string | null
  limit?: number
}

export type MatchResult =
  | { status: 'ok'; rows: unknown[][]; total: number; phoneChecked: boolean }
  | { status: 'no_match'; phoneChecked: boolean }
  | { status: 'query_too_short'; min: number }
  | { status: 'missing_column'; column: string }
  | { status: 'no_sender_phone' }

export function matchRows(header: unknown[], dataRows: unknown[][], opts: MatchOptions): MatchResult {
  const matchType: MatchType = opts.matchType === 'contains' ? 'contains' : 'exact'
  const query = normalizeCell(opts.query)
  if (!query) return { status: 'no_match', phoneChecked: false }
  if (matchType === 'contains' && query.length < CONTAINS_MIN_CHARS) {
    return { status: 'query_too_short', min: CONTAINS_MIN_CHARS }
  }

  let refIdx = -1
  if (opts.referenceColumn?.trim()) {
    refIdx = findHeader(header, opts.referenceColumn)
    if (refIdx === -1) return { status: 'missing_column', column: opts.referenceColumn.trim() }
  }

  let phoneIdx = -1
  const phoneChecked = !!opts.phoneColumn?.trim()
  if (phoneChecked) {
    phoneIdx = findHeader(header, opts.phoneColumn)
    if (phoneIdx === -1) return { status: 'missing_column', column: opts.phoneColumn!.trim() }
    if (normalizePhone(opts.senderPhone).length < 9) return { status: 'no_sender_phone' }
  }

  const hit = (cell: unknown) => {
    const v = normalizeCell(cell)
    return matchType === 'exact' ? v === query : v.includes(query)
  }

  const matched = dataRows.filter((row) => {
    if (phoneChecked && !phonesMatch(row[phoneIdx], opts.senderPhone)) return false
    return refIdx !== -1 ? hit(row[refIdx]) : row.some(hit)
  })

  if (matched.length === 0) return { status: 'no_match', phoneChecked }
  const limit = opts.limit ?? (matchType === 'exact' ? EXACT_RESULT_LIMIT : CONTAINS_RESULT_LIMIT)
  return { status: 'ok', rows: matched.slice(0, limit), total: matched.length, phoneChecked }
}

/** Parse "Status, Total" into normalized names; empty = all columns. */
export function parseColumnList(value: string | null | undefined): string[] {
  return String(value ?? '')
    .split(',')
    .map((c) => normalizeCell(c))
    .filter(Boolean)
}

/** Turn matched rows into header→value records, limited to the allowed columns. */
export function rowsToRecords(header: unknown[], rows: unknown[][], returnColumns?: string | null): Record<string, string>[] {
  const allowed = parseColumnList(returnColumns)
  return rows.map((row) => {
    const rec: Record<string, string> = {}
    header.forEach((h, i) => {
      const name = String(h ?? '').trim()
      if (!name) return
      if (allowed.length && !allowed.includes(normalizeCell(name))) return
      rec[name] = String(row[i] ?? '')
    })
    return rec
  })
}

/** The text the AI receives for one spreadsheet. */
export function describeMatch(label: string, query: string, header: unknown[], result: MatchResult, returnColumns?: string | null): string {
  switch (result.status) {
    case 'ok': {
      const lines = rowsToRecords(header, result.rows, returnColumns).map((rec) =>
        Object.entries(rec).map(([k, v]) => `${k}: ${v}`).join(', '),
      )
      let text = `Spreadsheet "${label}" — ${result.total} record(s) found:\n${lines.join('\n---\n')}`
      if (result.total > result.rows.length) {
        text += `\n(${result.total - result.rows.length} more matches not shown — ask the customer for more specific details.)`
      }
      return text
    }
    case 'no_match':
      return result.phoneChecked
        ? `[${label}] No record found for "${query}" linked to this customer's WhatsApp number. Do not say whether "${query}" exists. Suggest they message from the phone number registered with the business, or contact the business directly.`
        : `[${label}] No record found for "${query}".`
    case 'query_too_short':
      return `[${label}] "${query}" is too short to search. Ask the customer for the full name or reference (at least ${result.min} characters).`
    case 'missing_column':
      return `[${label}] This spreadsheet is not set up correctly right now. Tell the customer the information is temporarily unavailable.`
    case 'no_sender_phone':
      return `[${label}] This information can only be shared with the customer's registered phone number, which could not be confirmed. Tell the customer it can't be looked up here.`
  }
}
