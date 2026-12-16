/**
 * Turns the AI's reading of a past paper into clean draft questions.
 * Nothing here is saved: the teacher reviews the drafts first.
 */

export const EXTRACT_MAX_BYTES = 4 * 1024 * 1024 // Vercel caps request bodies at 4.5 MB
export const EXTRACT_MAX_QUESTIONS = 60
export const EXTRACT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const

export interface DraftQuestion {
  question: string
  options: Array<{ key: string; label: string }>
  /** option key, or null when the AI could not tell */
  correct_answer: string | null
  explanation: string
  /** true when the teacher should double-check the answer */
  needs_review: boolean
}

export const EXTRACT_PROMPT = `You are helping a teacher turn an exam or past paper into a multiple-choice quiz.

Read the attached paper and extract every MULTIPLE-CHOICE question you can find.

Rules:
- Copy each question and its answer options exactly as printed. Fix only obvious scanning errors.
- Keep the options in their printed order.
- "correct": the letter of the correct option (A, B, C …). If an answer key is printed, use it. Otherwise work it out yourself and set "confident" to false if you are not sure.
- "explanation": one or two short sentences a student would find helpful, saying why the answer is right.
- Skip questions that are not multiple choice (essays, structured or long-answer questions), and questions that cannot be answered without a diagram, graph, map or picture. Count them in "skipped".
- Never invent questions that are not on the paper.`

/** JSON schema for Gemini's structured output (plain object so this file stays SDK-free). */
export const EXTRACT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          question: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          correct: { type: 'STRING' },
          explanation: { type: 'STRING' },
          confident: { type: 'BOOLEAN' },
        },
        required: ['question', 'options', 'correct', 'confident'],
      },
    },
    skipped: { type: 'INTEGER' },
  },
  required: ['questions', 'skipped'],
} as const

const LETTERS = 'ABCDEFGHIJ'

/** Strip a printed "A." / "(b)" / "C)" prefix from an option. */
function stripOptionPrefix(s: string): string {
  return s.replace(/^\s*\(?[A-Ja-j]\s*[\).:]\s+/, '').trim()
}

export function normalizeExtraction(raw: unknown): { questions: DraftQuestion[]; skipped: number } {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const list = Array.isArray(obj.questions) ? obj.questions : []
  let skipped = Number.isFinite(Number(obj.skipped)) ? Math.max(0, Math.round(Number(obj.skipped))) : 0

  const questions: DraftQuestion[] = []
  for (const item of list) {
    const q = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const text = String(q.question ?? '').trim()
    const labels = (Array.isArray(q.options) ? q.options : [])
      .map((o) => stripOptionPrefix(String(o ?? '')))
      .filter(Boolean)
      .slice(0, LETTERS.length)
    if (!text || labels.length < 2) {
      skipped++
      continue
    }
    const options = labels.map((label, i) => ({ key: LETTERS[i], label }))
    const letter = String(q.correct ?? '').trim().toUpperCase().replace(/[^A-J]/g, '').slice(0, 1)
    const correct = options.some((o) => o.key === letter) ? letter : null
    questions.push({
      question: text.slice(0, 900),
      options,
      correct_answer: correct,
      explanation: String(q.explanation ?? '').trim().slice(0, 600),
      needs_review: q.confident !== true || correct === null,
    })
    if (questions.length >= EXTRACT_MAX_QUESTIONS) break
  }
  return { questions, skipped }
}
