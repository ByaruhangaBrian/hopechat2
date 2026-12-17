/**
 * Entry-screening routing helpers (pure, unit-tested).
 *
 * A routed test declares `route_rules: { fieldKey: value }`. It is reached
 * when every rule equals the student's screening answer for that key. A key the
 * test doesn't mention (e.g. "Any class") doesn't constrain it.
 */

export type RouteRules = Record<string, string> | null | undefined

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase()

/** True when every rule matches the given answers. Empty rules never match. */
export function routeMatches(rules: RouteRules, answers: Record<string, string>): boolean {
  const entries = Object.entries(rules ?? {})
  return entries.length > 0 && entries.every(([k, v]) => norm(v) === norm(answers[k]))
}

/**
 * Options of a screening question that still lead to at least one live test,
 * given the answers so far. Later questions (not yet answered) don't rule a
 * test out, so a class with any live test stays offered.
 */
export function reachableOptions(
  fieldKey: string,
  options: string[],
  prior: Record<string, string>,
  liveRules: RouteRules[],
): string[] {
  const usable = liveRules.filter((r) => Object.keys(r ?? {}).length > 0) as Record<string, string>[]
  return options.filter((opt) =>
    usable.some((rules) =>
      Object.entries(rules).every(([k, v]) => {
        if (k === fieldKey) return norm(v) === norm(opt)
        if (k in prior) return norm(v) === norm(prior[k])
        return true
      }),
    ),
  )
}
