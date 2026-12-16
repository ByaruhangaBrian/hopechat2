import { NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { resolveBusinessId } from '@/lib/business-context'
import { checkCredits, consumeCredits, getCreditCost } from '@/lib/credits'
import { getGlobalGeminiKey } from '@/lib/automations/gemini-client'
import { logAIUsage } from '@/lib/ai-usage'
import {
  EXTRACT_MAX_BYTES,
  EXTRACT_MIME_TYPES,
  EXTRACT_PROMPT,
  EXTRACT_SCHEMA,
  normalizeExtraction,
} from '@/lib/tests/extract'

// Reading a long paper can take a while.
export const maxDuration = 60

const NO_CACHE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' }
const MODEL = 'gemini-2.5-flash'

/** GET: what an extraction costs and the current balance (shown before upload). */
export async function GET() {
  const { admin, effectiveBusinessId, error } = await resolveBusinessId()
  if (error) return error
  const cost = await getCreditCost('question_extraction')
  const { data } = await admin
    .from('businesses')
    .select('credits_remaining')
    .eq('id', effectiveBusinessId)
    .maybeSingle()
  return NextResponse.json(
    { cost, balance: data?.credits_remaining ?? 0, max_bytes: EXTRACT_MAX_BYTES },
    { headers: NO_CACHE },
  )
}

/**
 * POST multipart { file }: the AI reads a past paper and returns draft
 * questions. Nothing is saved; credits are charged only when at least one
 * question comes back.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const started = Date.now()
  const { id: testId } = await params
  const { admin, effectiveBusinessId, error } = await resolveBusinessId()
  if (error) return error

  const { data: test } = await admin
    .from('tests')
    .select('id')
    .eq('id', testId)
    .eq('business_id', effectiveBusinessId)
    .maybeSingle()
  if (!test) return NextResponse.json({ error: 'Test not found' }, { status: 404 })

  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  if (!file || typeof file === 'string') {
    return NextResponse.json({ error: 'Choose a PDF or photo of the paper.' }, { status: 400 })
  }
  if (!(EXTRACT_MIME_TYPES as readonly string[]).includes(file.type)) {
    return NextResponse.json({ error: 'Only PDF, JPG, PNG or WebP files can be read.' }, { status: 400 })
  }
  if (file.size > EXTRACT_MAX_BYTES) {
    return NextResponse.json({ error: 'The file is larger than 4 MB. Split the paper or upload photos of the pages.' }, { status: 413 })
  }

  const gate = await checkCredits(effectiveBusinessId, 'question_extraction')
  if (!gate.ok) {
    return NextResponse.json(
      { error: `Not enough credits: this needs ${gate.required} and you have ${gate.remaining}. Top up in Plan & Billing.` },
      { status: 402 },
    )
  }

  const apiKey = (await getGlobalGeminiKey()) || process.env.GEMINI_API_KEY || ''
  if (!apiKey) return NextResponse.json({ error: 'The AI is not configured yet.' }, { status: 503 })

  const data = Buffer.from(await file.arrayBuffer()).toString('base64')
  const ai = new GoogleGenAI({ apiKey })

  let parsed: unknown
  let usage: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number } | undefined
  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        {
          role: 'user',
          parts: [{ inlineData: { mimeType: file.type, data } }, { text: EXTRACT_PROMPT }],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        responseSchema: EXTRACT_SCHEMA as any,
        temperature: 0.2,
      },
    })
    usage = response.usageMetadata
    parsed = JSON.parse(response.text || '{}')
  } catch (err) {
    console.error('[tests/extract] AI error:', err)
    void logAIUsage({
      businessId: effectiveBusinessId,
      action: 'document_summary',
      model: MODEL,
      latencyMs: Date.now() - started,
      success: false,
      errorMessage: err instanceof Error ? err.message : String(err),
      metadata: { feature: 'past_paper_extraction', test_id: testId },
    })
    return NextResponse.json(
      { error: 'The AI could not read this file. Try a clearer scan or a smaller file. No credits were used.' },
      { status: 502 },
    )
  }

  const { questions, skipped } = normalizeExtraction(parsed)
  if (questions.length === 0) {
    return NextResponse.json(
      { questions: [], skipped, credits_used: 0, message: 'No multiple-choice questions were found. No credits were used.' },
      { headers: NO_CACHE },
    )
  }

  const charge = await consumeCredits(effectiveBusinessId, 'question_extraction', {
    description: `Past paper read: ${questions.length} question(s) extracted`,
    referenceId: testId,
    metadata: { test_id: testId, file_name: file.name, extracted: questions.length, skipped },
  })
  if (!charge.ok) {
    return NextResponse.json({ error: 'Not enough credits to finish. Top up in Plan & Billing.' }, { status: 402 })
  }
  const cost = await getCreditCost('question_extraction')

  void logAIUsage({
    businessId: effectiveBusinessId,
    action: 'document_summary',
    model: MODEL,
    inputTokens: usage?.promptTokenCount ?? 0,
    outputTokens: usage?.candidatesTokenCount ?? 0,
    totalTokens: usage?.totalTokenCount ?? 0,
    latencyMs: Date.now() - started,
    creditsUsed: cost,
    metadata: { feature: 'past_paper_extraction', test_id: testId, extracted: questions.length, skipped },
  })

  return NextResponse.json(
    { questions, skipped, credits_used: cost, balance: charge.newBalance },
    { headers: NO_CACHE },
  )
}
