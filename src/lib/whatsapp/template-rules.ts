/**
 * Meta's rules for WhatsApp message templates, checked before submitting so
 * owners see a plain explanation instead of a rejection. Shared by the
 * template form (live checks) and the create API (final check).
 */

export const TEMPLATE_BODY_MAX = 1024
export const TEMPLATE_HEADER_MAX = 60
export const TEMPLATE_FOOTER_MAX = 60

export type TemplateCategory = 'Marketing' | 'Utility'

export interface TemplateDraft {
  name: string
  language: string
  category: TemplateCategory
  headerText?: string
  body: string
  footer?: string
  /** Sample value for each {{n}}, in order — Meta requires one per variable. */
  samples: string[]
}

/** "Order Confirmation!" → "order_confirmation" (Meta allows a–z, 0–9, _). */
export function toTemplateName(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 512)
}

const VAR_RE = /\{\{\s*(\d+)\s*\}\}/g

/** The variable numbers used in a text, in order of first appearance. */
export function findVariables(text: string): number[] {
  const seen: number[] = []
  for (const m of text.matchAll(VAR_RE)) {
    const n = Number(m[1])
    if (!seen.includes(n)) seen.push(n)
  }
  return seen
}

/** The next variable number to insert (1 when there are none). */
export function nextVariable(text: string): number {
  const vars = findVariables(text)
  return vars.length ? Math.max(...vars) + 1 : 1
}

/** Body with each {{n}} replaced by its sample, for the preview. */
export function fillSamples(text: string, samples: string[]): string {
  return text.replace(VAR_RE, (whole, n) => samples[Number(n) - 1]?.trim() || whole)
}

/** Plain-language problems Meta would reject the template for. Empty = OK. */
export function checkTemplate(t: TemplateDraft): string[] {
  const problems: string[] = []
  const body = t.body.trim()

  if (!t.name) problems.push('Give the template a name.')
  else if (!/^[a-z0-9_]+$/.test(t.name)) problems.push('The name can only use lowercase letters, numbers and underscores.')

  if (!t.language) problems.push('Choose a language.')

  if (!body) problems.push('Write the message.')
  if (body.length > TEMPLATE_BODY_MAX) problems.push(`The message is too long (${body.length}/${TEMPLATE_BODY_MAX} characters).`)

  const vars = findVariables(body)
  const sorted = [...vars].sort((a, b) => a - b)
  if (sorted.some((n, i) => n !== i + 1)) {
    problems.push('Number the blanks in order: {{1}}, {{2}}, {{3}}… with none skipped.')
  }
  if (/^\{\{\s*\d+\s*\}\}/.test(body) || /\{\{\s*\d+\s*\}\}[.!?]?$/.test(body)) {
    problems.push('The message can’t start or end with a blank. Add some words before or after it.')
  }
  if (/\}\}\s*\{\{/.test(body)) {
    problems.push('Two blanks can’t sit next to each other. Put words between them.')
  }
  if (vars.length > 0) {
    const words = body.replace(VAR_RE, ' ').split(/\s+/).filter(Boolean).length
    if (words < vars.length * 3) problems.push('Too many blanks for a short message. Add more words around them.')
  }
  vars.forEach((n) => {
    if (!t.samples[n - 1]?.trim()) problems.push(`Add an example for blank {{${n}}} (Meta reviews the message with it).`)
  })

  const header = (t.headerText || '').trim()
  if (header.length > TEMPLATE_HEADER_MAX) problems.push(`The title is too long (${header.length}/${TEMPLATE_HEADER_MAX}).`)
  if (findVariables(header).length) problems.push('The title can’t contain blanks.')

  const footer = (t.footer || '').trim()
  if (footer.length > TEMPLATE_FOOTER_MAX) problems.push(`The footer is too long (${footer.length}/${TEMPLATE_FOOTER_MAX}).`)
  if (findVariables(footer).length) problems.push('The footer can’t contain blanks.')

  return problems
}

/** The `components` array Meta's create-template API expects. */
export function toMetaComponents(t: TemplateDraft): Array<Record<string, unknown>> {
  const components: Array<Record<string, unknown>> = []
  const header = (t.headerText || '').trim()
  if (header) components.push({ type: 'HEADER', format: 'TEXT', text: header })
  const body = t.body.trim()
  const vars = findVariables(body)
  components.push(
    vars.length
      ? { type: 'BODY', text: body, example: { body_text: [vars.map((n) => t.samples[n - 1].trim())] } }
      : { type: 'BODY', text: body },
  )
  const footer = (t.footer || '').trim()
  if (footer) components.push({ type: 'FOOTER', text: footer })
  return components
}

/** Common languages, labelled for owners. Meta's codes are exact. */
export const TEMPLATE_LANGUAGES: Array<{ code: string; label: string }> = [
  { code: 'en_US', label: 'English (US)' },
  { code: 'en_GB', label: 'English (UK)' },
  { code: 'en', label: 'English' },
  { code: 'sw', label: 'Swahili' },
  { code: 'fr', label: 'French' },
  { code: 'ar', label: 'Arabic' },
  { code: 'pt_BR', label: 'Portuguese (Brazil)' },
  { code: 'pt_PT', label: 'Portuguese (Portugal)' },
  { code: 'es', label: 'Spanish' },
  { code: 'de', label: 'German' },
  { code: 'zu', label: 'Zulu' },
  { code: 'af', label: 'Afrikaans' },
]

/** Meta's rejection codes in plain words, for the owner. */
export function explainRejection(code: string | undefined): string {
  switch ((code || '').toUpperCase()) {
    case 'INVALID_FORMAT':
      return 'Meta says the format is wrong: check the blanks ({{1}}, {{2}}…) are in order and not at the start or end.'
    case 'TAG_CONTENT_MISMATCH':
      return 'The category doesn’t match the message. Promotions must be Marketing; Utility is only for updates about something the customer already did.'
    case 'ABUSIVE_CONTENT':
      return 'Meta flagged the wording as against its policies. Rewrite the message more neutrally.'
    case 'PROMOTIONAL':
      return 'This reads like a promotion. Choose the Marketing category.'
    case 'SCAM':
      return 'Meta thinks this could look like a scam. Avoid urgent money requests and unknown links.'
    case 'NONE':
    case '':
      return 'Meta rejected it without a reason. Try rewording it, or appeal in WhatsApp Manager.'
    default:
      return `Meta rejected it (${code}). Try rewording it, or appeal in WhatsApp Manager.`
  }
}
