/**
 * Turns questions pasted from Word, a PDF or WhatsApp into draft questions.
 * Free and local (no AI). Understands the common exam layout:
 *
 *   1. What is 2 + 2?
 *   A) 3
 *   B) 4
 *   Answer: B
 *   Explanation: two and two make four.
 *
 * Option markers may be "A)", "A.", "(a)", "a:" or "A -". A trailing "*" or
 * "(correct)" on an option also marks it correct.
 */

import type { DraftQuestion } from './extract'

const OPTION_RE = /^\s*\(?([A-Ja-j])\s*(?:[\).:]|\s-)\s*(.+)$/
const QUESTION_RE = /^\s*(?:q(?:uestion)?\s*)?(\d{1,3})\s*[\).:-]\s*(.+)$/i
const ANSWER_RE = /^\s*(?:correct\s+)?(?:answer|ans|key)\s*[:=-]?\s*\(?([A-Ja-j])\)?\b/i
const EXPLAIN_RE = /^\s*(?:explanation|reason|because|why)\s*[:=-]\s*(.+)$/i
const STAR_RE = /\s*(?:\*|\(correct\)|✓|✔)\s*$/i

export interface PasteResult {
  questions: DraftQuestion[]
  /** blocks that could not be read as a question (fewer than 2 options) */
  problems: string[]
}

export function parsePastedQuestions(text: string): PasteResult {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n')
  const blocks: string[][] = []
  let cur: string[] = []

  const flush = () => {
    if (cur.some((l) => l.trim())) blocks.push(cur)
    cur = []
  }

  for (const line of lines) {
    // A numbered line that isn't an option starts a new question.
    if (QUESTION_RE.test(line) && !OPTION_RE.test(line)) flush()
    cur.push(line)
  }
  flush()

  const questions: DraftQuestion[] = []
  const problems: string[] = []

  for (const block of blocks) {
    const stem: string[] = []
    const options: Array<{ key: string; label: string }> = []
    let answer: string | null = null
    let explanation = ''

    for (const raw of block) {
      const line = raw.trim()
      if (!line) continue
      const ans = line.match(ANSWER_RE)
      if (ans) {
        answer = ans[1].toUpperCase()
        continue
      }
      const exp = line.match(EXPLAIN_RE)
      if (exp) {
        explanation = exp[1].trim()
        continue
      }
      const opt = line.match(OPTION_RE)
      if (opt && (options.length > 0 || stem.length > 0)) {
        let label = opt[2].trim()
        const starred = STAR_RE.test(label)
        if (starred) label = label.replace(STAR_RE, '').trim()
        const key = String.fromCharCode(65 + options.length)
        options.push({ key, label })
        if (starred) answer = key
        continue
      }
      if (options.length === 0) {
        const q = line.match(QUESTION_RE)
        stem.push(q && stem.length === 0 ? q[2] : line)
      } else if (explanation) {
        explanation += ` ${line}`
      } else {
        // A wrapped option line continues the previous option.
        options[options.length - 1].label += ` ${line}`
      }
    }

    const question = stem.join(' ').trim()
    if (!question || options.length < 2) {
      const preview = (question || block.join(' ').trim()).slice(0, 60)
      if (preview) problems.push(preview)
      continue
    }
    const correct = answer && options.some((o) => o.key === answer) ? answer : null
    questions.push({
      question,
      options,
      correct_answer: correct,
      explanation,
      needs_review: correct === null,
    })
  }

  return { questions, problems }
}
