import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/automations/admin-client';
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { getBusinessAiConfig, invalidateAiConfigCache } from '@/lib/whatsapp/ai-config-cache';
import { buildSystemInstruction } from '@/lib/whatsapp/ai-worker';
import { generateGeminiResponse } from '@/lib/automations/gemini-client';
import { checkCredits, consumeCredits } from '@/lib/credits';
import { detectEscalation, normalizeEscalationPolicy, stripEscalationMarker } from '@/lib/ai/escalation';

export const maxDuration = 60;

const MAX_TURNS = 20;
const MAX_CHARS = 1000;

/**
 * Dashboard "Try your assistant": the owner chats with their AI using the
 * same instructions, knowledge and spreadsheets as live WhatsApp replies,
 * but nothing is sent to anyone. Each reply costs the same as a real one
 * (1 AI chat credit by default) because it makes the same Gemini call.
 */
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const limit = checkRateLimit(`ai-try:${user.id}`, RATE_LIMITS.aiTry);
  if (!limit.success) return rateLimitResponse(limit);

  const { data: profile } = await supabase.from('profiles').select('business_id').eq('user_id', user.id).maybeSingle();
  if (!profile?.business_id) return NextResponse.json({ error: 'Business not found' }, { status: 404 });
  const businessId = profile.business_id as string;

  const body = await req.json().catch(() => ({}));
  const turns = (Array.isArray(body.messages) ? body.messages : [])
    .slice(-MAX_TURNS)
    .map((m: any) => ({
      role: m?.role === 'assistant' ? ('model' as const) : ('user' as const),
      text: String(m?.text ?? '').slice(0, MAX_CHARS).trim(),
    }))
    .filter((m: { text: string }) => m.text);
  const last = turns[turns.length - 1];
  if (!last || last.role !== 'user') {
    return NextResponse.json({ error: 'Type a message to send' }, { status: 400 });
  }

  // AI settings are stored per user; use the business's saved settings.
  const db = supabaseAdmin();
  const { data: settingsRow } = await db
    .from('ai_settings')
    .select('user_id')
    .eq('business_id', businessId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!settingsRow?.user_id) {
    return NextResponse.json({ error: 'Save your AI settings first, then try again.' }, { status: 400 });
  }
  // Always test the latest saved settings, not a cached copy.
  invalidateAiConfigCache(settingsRow.user_id);
  const aiConfig = await getBusinessAiConfig(settingsRow.user_id);
  if (!aiConfig) return NextResponse.json({ error: 'Save your AI settings first, then try again.' }, { status: 400 });

  const gate = await checkCredits(businessId, 'ai_chat');
  if (!gate.ok) {
    return NextResponse.json(
      { error: `Not enough credits to test (${gate.remaining} left, ${gate.required} needed). Top up in Settings → Plan & Billing.` },
      { status: 402 },
    );
  }

  const { systemInstruction, businessSettings, hasAiTestOffers } = await buildSystemInstruction(businessId, aiConfig);

  let aiText: string;
  try {
    aiText = await generateGeminiResponse(
      last.text,
      systemInstruction,
      turns.slice(0, -1).map((t: { role: 'user' | 'model'; text: string }) => ({ role: t.role, parts: [{ text: t.text }] })),
      aiConfig.api_key,
      businessId,
      undefined,
      {
        action: 'chat_response',
        metadata: { source: 'dashboard_try' },
        // Same tools as live chats; test offers are simulated in preview mode.
        tools: hasAiTestOffers ? ['search_business_data', 'start_test'] : ['search_business_data'],
      },
    );
  } catch (err: any) {
    console.error('[ai-try] generation failed:', err?.message);
    return NextResponse.json({ error: 'The assistant didn’t answer. Try again in a moment.' }, { status: 502 });
  }

  await consumeCredits(businessId, 'ai_chat', {
    userId: user.id,
    description: 'Try your assistant (dashboard test)',
    metadata: { source: 'dashboard_try' },
  });

  const policy = normalizeEscalationPolicy(businessSettings.escalation);
  const escalated = policy.enabled
    ? detectEscalation({ aiText, lastUserMessage: last.text, keywords: policy.keywords }).escalated
    : false;

  return NextResponse.json({
    reply: stripEscalationMarker(aiText),
    escalated,
    ai_enabled: aiConfig.is_enabled,
  });
}
