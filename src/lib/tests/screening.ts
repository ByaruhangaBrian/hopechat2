/**
 * The Class → Subject screening, as the dashboard sees it.
 *
 * Stored the way the runtime already reads it: the entry test's two
 * `intro_fields` (class first, subject second), and each target test's
 * `route_rules = { <classKey>: 'S6', <subjectKey>: 'Maths' }`. Teachers only
 * ever pick a class and a subject; the keys stay out of sight and stable, so
 * renaming a question never breaks routing.
 */

export interface ScreeningConfig {
  entryId: string | null
  classKey: string
  classLabel: string
  /** 'text' = students type their class; routing then uses the subject only */
  classType: 'choice' | 'text'
  classes: string[]
  subjectKey: string
  subjectLabel: string
  subjects: string[]
}

export interface ScreeningTestLike {
  id: string
  is_entry?: boolean | null
  is_active?: boolean | null
  intro_fields?: unknown
  route_rules?: Record<string, string> | null
}

export interface Cell {
  /** '*' when the class is typed (not routed) */
  cls: string
  subject: string
}

export const ANY_CLASS = '*'

export const DEFAULT_SCREENING: Omit<ScreeningConfig, 'entryId'> = {
  classKey: 'class',
  classLabel: 'Which class are you in?',
  classType: 'choice',
  classes: [],
  subjectKey: 'subject',
  subjectLabel: 'Which subject do you want to practise?',
  subjects: [],
}

const same = (a: unknown, b: unknown) =>
  String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase()

function cleanList(list: unknown): string[] {
  const out: string[] = []
  for (const v of Array.isArray(list) ? list : []) {
    const s = String(v ?? '').trim()
    if (s && !out.some((o) => same(o, s))) out.push(s)
  }
  return out
}

export function readScreening(tests: ScreeningTestLike[]): ScreeningConfig {
  const entry = tests.find((t) => t.is_entry === true) ?? null
  const fields = (Array.isArray(entry?.intro_fields) ? entry!.intro_fields : []) as Array<Record<string, unknown>>
  if (!entry || fields.length === 0) return { entryId: entry?.id ?? null, ...DEFAULT_SCREENING }

  // One field: it's the routing (subject) question.
  const classField = fields.length >= 2 ? fields[0] : null
  const subjectField = fields.length >= 2 ? fields[1] : fields[0]
  return {
    entryId: entry.id,
    classKey: String(classField?.key || DEFAULT_SCREENING.classKey),
    classLabel: String(classField?.label || DEFAULT_SCREENING.classLabel),
    classType: classField ? (classField.type === 'text' ? 'text' : 'choice') : 'text',
    classes: classField?.type === 'text' ? [] : cleanList(classField?.options),
    subjectKey: String(subjectField?.key || DEFAULT_SCREENING.subjectKey),
    subjectLabel: String(subjectField?.label || DEFAULT_SCREENING.subjectLabel),
    subjects: cleanList(subjectField?.options),
  }
}

export function introFieldsFor(s: ScreeningConfig) {
  return [
    { key: s.classKey, label: s.classLabel.trim(), type: s.classType, options: s.classType === 'choice' ? s.classes : [] },
    { key: s.subjectKey, label: s.subjectLabel.trim(), type: 'choice' as const, options: s.subjects },
  ]
}

/** Rows of the coverage grid. */
export function rowsOf(s: ScreeningConfig): string[] {
  return s.classType === 'choice' ? s.classes : [ANY_CLASS]
}

/** Which grid cell a test sits in, or null when it isn't routed from screening. */
export function cellOf(test: ScreeningTestLike, s: ScreeningConfig): Cell | null {
  if (test.is_entry) return null
  const rules = test.route_rules || {}
  if (Object.keys(rules).length === 0) return null
  const subject = s.subjects.find((x) => same(x, rules[s.subjectKey]))
  if (!subject) return null
  if (s.classType === 'text') {
    return Object.keys(rules).every((k) => k === s.subjectKey) ? { cls: ANY_CLASS, subject } : null
  }
  const cls = s.classes.find((x) => same(x, rules[s.classKey]))
  if (!cls) return null
  return Object.keys(rules).every((k) => k === s.classKey || k === s.subjectKey) ? { cls, subject } : null
}

export function rulesFor(s: ScreeningConfig, cell: Cell | null): Record<string, string> | null {
  if (!cell) return null
  if (s.classType === 'text' || cell.cls === ANY_CLASS) return { [s.subjectKey]: cell.subject }
  return { [s.classKey]: cell.cls, [s.subjectKey]: cell.subject }
}

/**
 * After the screening changes, the route_rules each test should now have.
 * Tests whose class or subject was removed are taken off the grid. Rules that
 * screening doesn't own (other keys) are left alone.
 */
export function reroute(
  tests: ScreeningTestLike[],
  before: ScreeningConfig,
  after: ScreeningConfig,
): Array<{ id: string; route_rules: Record<string, string> | null }> {
  const changes: Array<{ id: string; route_rules: Record<string, string> | null }> = []
  const owned = new Set([before.classKey, before.subjectKey])
  for (const t of tests) {
    if (t.is_entry) continue
    const rules = t.route_rules || {}
    const keys = Object.keys(rules)
    if (keys.length === 0 || !keys.every((k) => owned.has(k))) continue

    const old = cellOf(t, before)
    let next: Record<string, string> | null = null
    if (old) {
      const subject = after.subjects.find((x) => same(x, old.subject))
      const cls =
        after.classType === 'text'
          ? ANY_CLASS
          : old.cls === ANY_CLASS
            ? undefined
            : after.classes.find((x) => same(x, old.cls))
      if (subject && cls) next = rulesFor(after, { cls, subject })
    }
    if (JSON.stringify(next) !== JSON.stringify(keys.length ? rules : null)) {
      changes.push({ id: t.id, route_rules: next })
    }
  }
  return changes
}

/** Display text for a cell. */
export function cellLabel(cell: Cell | null): string {
  if (!cell) return 'Not in screening'
  return cell.cls === ANY_CLASS ? cell.subject : `${cell.cls} · ${cell.subject}`
}
