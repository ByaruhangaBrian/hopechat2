/**
 * How a test question is laid out on WhatsApp. Shared by the runtime (which
 * sends it) and the dashboard preview (which shows teachers the same thing).
 *
 * WhatsApp limits: up to 3 reply buttons with 20-character titles, or a list
 * of up to 10 rows with 24-character titles, and a body of 1024 characters.
 * Layout (same for every question, so students learn it once):
 *
 *   *Question 1 of 10*
 *
 *   What is 2 + 2?
 *
 *   A) 3
 *   B) 4
 *   C) 5
 *   [Option A] [Option B] [Option C]
 *
 * Answers always sit in the body, so long answers are never cut off and the
 * buttons stay short and uniform.
 */

export const WA_BUTTON_MAX = 3
export const WA_BUTTON_CHARS = 20
export const WA_LIST_CHARS = 24
export const WA_MAX_OPTIONS = 10
export const WA_BODY_MAX = 1024

export interface FormatOption {
  key: string
  label: string
}

export interface FormattedQuestion {
  /** Message body sent above the buttons. */
  body: string
  /** One entry per answer; `label` is what the button shows. */
  items: Array<{ key: string; label: string }>
  /** 'buttons' for up to 3 answers, otherwise a list. */
  kind: 'buttons' | 'list'
  /** Answers are listed in the body and buttons read "Option A" (always true). */
  lettered: boolean
  /** Problems a teacher should fix (shown in the preview, ignored at runtime). */
  warnings: string[]
}

export function optionLimit(count: number): number {
  return count <= WA_BUTTON_MAX ? WA_BUTTON_CHARS : WA_LIST_CHARS
}

/** Button text for an answer key: "Option A". Falls back to the bare key if long. */
export function optionButtonLabel(key: string, limit: number): string {
  const label = `Option ${key}`
  return label.length <= limit ? label : key.slice(0, limit)
}

export function formatQuestionForWhatsApp(
  question: string,
  rawOptions: FormatOption[],
  position?: { index: number; total: number },
): FormattedQuestion {
  const warnings: string[] = []
  const options = (rawOptions || [])
    .filter((o) => o && String(o.key ?? '').trim() && String(o.label ?? '').trim())
    .map((o) => ({ key: String(o.key).trim(), label: String(o.label).trim() }))

  if (options.length > WA_MAX_OPTIONS) {
    warnings.push(`WhatsApp shows at most ${WA_MAX_OPTIONS} answers; only the first ${WA_MAX_OPTIONS} will be sent.`)
  }
  const shown = options.slice(0, WA_MAX_OPTIONS)
  const kind: FormattedQuestion['kind'] = shown.length <= WA_BUTTON_MAX ? 'buttons' : 'list'
  const limit = optionLimit(shown.length)
  const lettered = shown.length > 0

  const header = position && position.total > 0 ? `*Question ${position.index + 1} of ${position.total}*\n\n` : ''
  let body = `${header}${String(question ?? '').trim()}`
  if (lettered) body = `${body}\n\n${shown.map((o) => `${o.key}) ${o.label}`).join('\n')}`
  const items = shown.map((o) => ({ key: o.key, label: optionButtonLabel(o.key, limit) }))

  if (body.length > WA_BODY_MAX) {
    warnings.push(`The question and answers are ${body.length} characters; WhatsApp allows ${WA_BODY_MAX}, so the end will be cut.`)
    body = `${body.slice(0, WA_BODY_MAX - 1)}…`
  }

  return { body, items, kind, lettered, warnings }
}
