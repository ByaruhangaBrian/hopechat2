import type {
  Automation,
  AutomationLogStepResult,
  AutomationStep,
  AutomationTriggerType,
  ConditionStepConfig,
  KeywordMatchTriggerConfig,
  SendMessageStepConfig,
  SendTemplateStepConfig,
  SendWebhookStepConfig,
  TagStepConfig,
  UpdateContactFieldStepConfig,
  WaitStepConfig,
  CreateDealStepConfig,
  AssignConversationStepConfig,
  AssignToAiStepConfig,
  LookupSpreadsheetStepConfig,
  WhatsAppInteractionStepConfig,
  WhatsAppFlowStepConfig,
  TriggerAutomationStepConfig,
  DispatchTestStepConfig,
} from '@/types'
import { supabaseAdmin } from './admin-client'
import { engineSendText, engineSendTemplate, engineSendInteractive, engineSendFlow } from './meta-send'
import { startTest } from '@/lib/tests/runtime'
import { getBusinessSettings } from '@/lib/tests/settings'
import { isWithinAiSchedule } from '@/lib/ai/schedule'
import { generateGeminiResponse } from './gemini-client'
import { getOrSetCache } from '@/lib/whatsapp/gemini-cache'
import { logHttpEvent } from '@/lib/logs/http-logs'
import { decrypt } from '@/lib/whatsapp/encryption'
import { getContactPhone, lookupRow } from '@/lib/integrations/google-sheets'
import { normalizeCell } from '@/lib/integrations/sheet-match'
import { consumeCredits, checkCredits } from '@/lib/credits'

// ------------------------------------------------------------
// Public API
// ------------------------------------------------------------

export interface AutomationContext {
  /** Raw message text, for keyword_match + message_content conditions. */
  message_text?: string
  /** Conversation the event belongs to, if any. */
  conversation_id?: string
  /** Arbitrary variables accumulated during execution. */
  vars?: Record<string, unknown>
  /** The tag id that was added, for tag_added trigger. */
  tag_id?: string
  /** Agent the conversation was assigned to, for conversation_assigned. */
  agent_id?: string
  /** The contact's name and phone, loaded once for {{contact.name}} / {{contact.phone}}. */
  contact?: { name?: string | null; phone?: string | null }
}

export interface DispatchInput {
  userId: string
  businessId: string
  triggerType: AutomationTriggerType
  contactId?: string | null
  context?: AutomationContext
  /**
   * Mutable collector for side effects produced during dispatch. Callers can
   * pass one in to learn whether, e.g., an `assign_to_ai` step sent an AI
   * reply — the inbound AI worker uses this to avoid sending a second reply.
   */
  effects?: AutomationEffects
}

export interface AutomationEffects {
  /** Set when a step actually sent an AI-generated reply to the customer. */
  aiReplied?: boolean
}

/**
 * Fire all active automations matching the given trigger for a user.
 *
 * Must never throw — callers use fire-and-forget from the webhook.
 * All errors are caught and logged; per-automation failures are
 * recorded into automation_logs with status='failed'.
 */
export async function runAutomationsForTrigger(input: DispatchInput): Promise<AutomationEffects> {
  const effects: AutomationEffects = input.effects ?? {}
  try {
    const db = supabaseAdmin()
    const { data: automations, error } = await db
      .from('automations')
      .select('*')
      .eq('business_id', input.businessId)
      .eq('trigger_type', input.triggerType)
      .eq('is_active', true)

    if (error) {
      console.error('[automations] fetch failed:', error)
      return effects
    }
    if (!automations || automations.length === 0) return effects

    for (const automation of automations as Automation[]) {
      if (!triggerMatches(automation, input.context)) continue
      try {
        await executeAutomation(automation, { ...input, effects })
      } catch (err) {
        console.error('[automations] execute failed:', automation.id, err)
      }
    }
  } catch (err) {
    console.error('[automations] dispatch failed:', err)
  }
  return effects
}

/**
 * Resume a run that was parked at a wait step. Called from the cron
 * endpoint after it grabs a due `automation_pending_executions` row.
 */
export async function resumePendingExecution(pending: {
  id: string
  automation_id: string
  user_id: string
  business_id: string
  contact_id: string | null
  log_id: string | null
  parent_step_id: string | null
  branch: 'yes' | 'no' | null
  next_step_position: number
  context: AutomationContext
}): Promise<void> {
  const db = supabaseAdmin()
  const { data: automation, error } = await db
    .from('automations')
    .select('*')
    .eq('id', pending.automation_id)
    .single()

  if (error || !automation) {
    console.error('[automations] resume: missing automation', pending.automation_id, error)
    await markPending(pending.id, 'failed')
    return
  }

  try {
    await executeStepsFrom({
      automation: automation as Automation,
      contactId: pending.contact_id,
      businessId: pending.business_id,
      context: pending.context ?? {},
      parentStepId: pending.parent_step_id,
      branch: pending.branch,
      startPosition: pending.next_step_position,
      logId: pending.log_id,
      triggerEvent: 'resumed_wait',
    })
    await markPending(pending.id, 'done')
  } catch (err) {
    console.error('[automations] resume failed:', err)
    await markPending(pending.id, 'failed')
  }
}

/**
 * Resume an automation that was waiting for a WhatsApp interaction.
 */
export async function resumeAutomationWithInteraction(
  messageId: string,
  interactionValue: string | Record<string, unknown>
): Promise<void> {
  const db = supabaseAdmin()

  // Find the pending execution
  const { data: pending, error } = await db
    .from('automation_pending_executions')
    .select('*')
    .eq('waiting_on_message_id', messageId)
    .eq('status', 'pending')
    .maybeSingle()

  if (error || !pending) {
    if (error) console.error('[automations] interactive resume error:', error)
    return
  }

  // Update context with the response
  const context = pending.context || {}
  context.vars = {
    ...(context.vars || {}),
    interaction_response: interactionValue,
  }

  // Resume it
  const { data: automation } = await db
    .from('automations')
    .select('*')
    .eq('id', pending.automation_id)
    .single()

  if (!automation) {
    await markPending(pending.id, 'failed')
    return
  }

  try {
    await executeStepsFrom({
      automation: automation as Automation,
      contactId: pending.contact_id,
      businessId: pending.business_id,
      context,
      parentStepId: pending.parent_step_id,
      branch: pending.branch,
      startPosition: pending.next_step_position,
      logId: pending.log_id,
      triggerEvent: 'resumed_interaction',
    })
    await markPending(pending.id, 'done')
  } catch (err) {
    console.error('[automations] interactive resume failed:', err)
    await markPending(pending.id, 'failed')
  }
}

// ------------------------------------------------------------
// Internal execution
// ------------------------------------------------------------

async function executeAutomation(automation: Automation, input: DispatchInput) {
  const db = supabaseAdmin()

  const { data: log, error: logErr } = await db
    .from('automation_logs')
    .insert({
      automation_id: automation.id,
      user_id: automation.user_id,
      business_id: input.businessId,
      contact_id: input.contactId ?? null,
      trigger_event: input.triggerType,
      steps_executed: [],
      status: 'success',
    })
    .select()
    .single()

  if (logErr || !log) {
    console.error('[automations] cannot create log:', logErr)
    return
  }

  await executeStepsFrom({
    automation,
    contactId: input.contactId ?? null,
    businessId: input.businessId,
    context: input.context ?? {},
    parentStepId: null,
    branch: null,
    startPosition: 0,
    logId: log.id,
    triggerEvent: input.triggerType,
    effects: input.effects,
  })

  // Atomic counter update via the SQL function from migration 007.
  // Doing this with a client-side read-modify-write raced when the
  // same automation fired for two contacts simultaneously — both
  // would read N and both write N+1, losing one count permanently.
  const { error: rpcErr } = await db.rpc('increment_automation_execution_count', {
    p_automation_id: automation.id,
  })
  if (rpcErr) {
    console.error('[automations] increment counter failed:', rpcErr)
  }
}

interface ExecuteArgs {
  automation: Automation
  contactId: string | null
  businessId: string
  context: AutomationContext
  parentStepId: string | null
  branch: 'yes' | 'no' | null
  startPosition: number
  logId: string | null
  triggerEvent: string
  effects?: AutomationEffects
}

async function executeStepsFrom(args: ExecuteArgs): Promise<void> {
  const db = supabaseAdmin()

  // Load the contact once so message text can use {{contact.name}} and
  // {{contact.phone}} (the builder offers them; they used to come out blank).
  if (args.contactId && !args.context.contact) {
    const { data: contact } = await db.from('contacts').select('name, phone').eq('id', args.contactId).maybeSingle()
    args.context.contact = { name: (contact?.name as string) ?? null, phone: (contact?.phone as string) ?? null }
  }

  const baseQuery = db
    .from('automation_steps')
    .select('*')
    .eq('automation_id', args.automation.id)
    .gte('position', args.startPosition)
    .order('position', { ascending: true })

  const scoped =
    args.parentStepId === null
      ? baseQuery.is('parent_step_id', null)
      : baseQuery.eq('parent_step_id', args.parentStepId).eq('branch', args.branch ?? 'yes')

  const { data: steps, error: stepsErr } = await scoped

  if (stepsErr) {
    console.error('[automations] steps fetch error:', stepsErr)
    await finalizeLog(args.logId, 'failed', stepsErr.message)
    return
  }

  if (!steps || steps.length === 0) {
    console.warn('[automations] no steps found for automation:', args.automation.id, 'parentStepId:', args.parentStepId, 'branch:', args.branch)
    if (args.parentStepId === null && args.logId) {
      await finalizeLog(args.logId, 'success', null)
    }
    return
  }

  console.log(`[automations] executing ${steps.length} steps for automation: ${args.automation.id}`)

  const results: AutomationLogStepResult[] = []
  let status: 'success' | 'partial' | 'failed' = 'success'
  let errorMessage: string | null = null

  for (const step of steps as AutomationStep[]) {
    // suspension points: `wait`, `whatsapp_interaction`, `whatsapp_flow`
    if (step.step_type === 'wait' || step.step_type === 'whatsapp_interaction' || step.step_type === 'whatsapp_flow' || step.step_type === 'dispatch_test') {
      try {
        const detail = await runStep(step, args)
        results.push({
          step_id: step.id,
          step_type: step.step_type,
          status: 'success',
          detail,
        })
        status = 'partial'
        await appendResults(args.logId, results, status, errorMessage)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        results.push({
          step_id: step.id,
          step_type: step.step_type,
          status: 'failed',
          detail: msg,
        })
        status = 'failed'
        errorMessage = msg
        await appendResults(args.logId, results, status, errorMessage)
      }
      return
    }

    try {
      if (step.step_type === 'condition') {
        const cfg = step.step_config as ConditionStepConfig
        const taken = await evaluateCondition(cfg, args)
        results.push({
          step_id: step.id,
          step_type: 'condition',
          status: 'success',
          detail: `branch=${taken ? 'yes' : 'no'}`,
        })
        // Recurse into the chosen branch at position 0 (children use their
        // own ordering within the branch scope).
        await executeStepsFrom({
          ...args,
          parentStepId: step.id,
          branch: taken ? 'yes' : 'no',
          startPosition: 0,
          logId: args.logId,
        })
        continue
      }

      const detail = await runStep(step, args)
      results.push({
        step_id: step.id,
        step_type: step.step_type,
        status: 'success',
        detail,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      results.push({
        step_id: step.id,
        step_type: step.step_type,
        status: 'failed',
        detail: msg,
      })
      status = 'failed'
      errorMessage = msg
      break
    }
  }

  if (args.parentStepId === null) {
    await appendResults(args.logId, results, status, errorMessage)
  } else {
    // Nested branch — just append results; parent scope decides final status.
    await appendResults(args.logId, results, null, errorMessage)
  }
}

async function runStep(step: AutomationStep, args: ExecuteArgs): Promise<string> {
  const db = supabaseAdmin()

  switch (step.step_type) {
    case 'send_message': {
      const cfg = step.step_config as SendMessageStepConfig
      if (!args.contactId) throw new Error('send_message needs a contact')
      const text = interpolate(cfg.text, args)
      if (!text.trim()) throw new Error('send_message has empty text')
      const conversationId = await resolveConversationId(args)
      const { whatsapp_message_id } = await engineSendText({
        userId: args.automation.user_id,
        conversationId,
        contactId: args.contactId,
        text,
      })
      return `sent via Meta (${whatsapp_message_id})`
    }

    case 'send_template': {
      const cfg = step.step_config as SendTemplateStepConfig
      if (!args.contactId) throw new Error('send_template needs a contact')
      if (!cfg.template_name) throw new Error('send_template needs template_name')
      const conversationId = await resolveConversationId(args)
      const params = cfg.variables
        ? Object.keys(cfg.variables)
          .sort((a, b) => {
            const na = Number(a)
            const nb = Number(b)
            const aNum = Number.isFinite(na)
            const bNum = Number.isFinite(nb)
            if (aNum && bNum) return na - nb
            if (aNum) return -1
            if (bNum) return 1
            return a.localeCompare(b)
          })
          .map((k) => String(cfg.variables![k]))
        : []
      const { whatsapp_message_id } = await engineSendTemplate({
        userId: args.automation.user_id,
        conversationId,
        contactId: args.contactId,
        templateName: cfg.template_name,
        language: cfg.language,
        params,
      })
      return `template sent via Meta (${whatsapp_message_id})`
    }

    case 'whatsapp_interaction': {
      const cfg = step.step_config as WhatsAppInteractionStepConfig
      if (!args.contactId) throw new Error('whatsapp_interaction needs a contact')

      // Credit gate for interactive form/flow
      const creditResult = await consumeCredits(args.businessId, 'interactive_form')
      if (!creditResult.ok) {
        console.error(`[automations] Insufficient credits for interactive_form on business ${args.businessId}: ${creditResult.reason}`)
        throw new Error(`Insufficient credits: ${creditResult.reason}`)
      }

      const conversationId = await resolveConversationId(args)

      const { data: settings } = await db
        .from('system_settings')
        .select('value')
        .eq('id', 'whatsapp_global')
        .maybeSingle()
      const timeoutHours = Number(settings?.value?.default_interaction_timeout_hours || 24)

      const { whatsapp_message_id } = await engineSendInteractive({
        userId: args.automation.user_id,
        conversationId,
        contactId: args.contactId,
        header: cfg.header ? interpolate(cfg.header, args) : undefined,
        body: interpolate(cfg.body, args),
        footer: cfg.footer ? interpolate(cfg.footer, args) : undefined,
        items: cfg.items.map((i) => ({ id: i.id, label: interpolate(i.label, args) })),
      })

      await db.from('automation_pending_executions').insert({
        automation_id: args.automation.id,
        user_id: args.automation.user_id,
        business_id: args.businessId,
        contact_id: args.contactId,
        log_id: args.logId,
        parent_step_id: args.parentStepId,
        branch: args.branch,
        next_step_position: step.position + 1,
        context: args.context,
        run_at: new Date(Date.now() + 1000 * 60 * 60 * timeoutHours).toISOString(),
        expires_at: new Date(Date.now() + 1000 * 60 * 60 * timeoutHours).toISOString(),
        status: 'pending',
        waiting_on_message_id: whatsapp_message_id,
      })

      return `interaction sent (${whatsapp_message_id}), parked for reply`
    }

    case 'whatsapp_flow': {
      const cfg = step.step_config as WhatsAppFlowStepConfig
      if (!args.contactId) throw new Error('whatsapp_flow needs a contact')

      // Credit gate for interactive form/flow
      const flowCreditResult = await consumeCredits(args.businessId, 'interactive_form')
      if (!flowCreditResult.ok) {
        console.error(`[automations] Insufficient credits for interactive_form on business ${args.businessId}: ${flowCreditResult.reason}`)
        throw new Error(`Insufficient credits: ${flowCreditResult.reason}`)
      }

      const conversationId = await resolveConversationId(args)

      const { whatsapp_message_id } = await engineSendFlow({
        userId: args.automation.user_id,
        conversationId,
        contactId: args.contactId,
        body: 'Please complete the form below:',
        flowId: cfg.flow_id,
        screenId: cfg.screen_id,
        data: cfg.initial_data,
      })

      await db.from('automation_pending_executions').insert({
        automation_id: args.automation.id,
        user_id: args.automation.user_id,
        business_id: args.businessId,
        contact_id: args.contactId,
        log_id: args.logId,
        parent_step_id: args.parentStepId,
        branch: args.branch,
        next_step_position: step.position + 1,
        context: args.context,
        run_at: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
        expires_at: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
        status: 'pending',
        waiting_on_message_id: whatsapp_message_id,
      })

      return `flow sent (${whatsapp_message_id}), parked for reply`
    }

    case 'trigger_automation': {
      const cfg = step.step_config as TriggerAutomationStepConfig
      if (!cfg.automation_id) throw new Error('trigger_automation needs automation_id')
      if (!args.contactId) throw new Error('trigger_automation needs contact_id')

      const { data: childAutomation } = await db
        .from('automations')
        .select('*')
        .eq('id', cfg.automation_id)
        .single()

      if (!childAutomation) throw new Error(`child automation ${cfg.automation_id} not found`)

      await executeAutomation(childAutomation as Automation, {
        userId: args.automation.user_id,
        businessId: args.businessId,
        triggerType: 'new_message_received',
        contactId: args.contactId,
        context: args.context,
        effects: args.effects,
      })

      return `triggered child automation ${cfg.automation_id}`
    }

    case 'dispatch_test': {
      const cfg = step.step_config as DispatchTestStepConfig
      if (!cfg.test_id) throw new Error('dispatch_test needs test_id')
      if (!args.contactId) throw new Error('dispatch_test needs a contact')

      await startTest(args.contactId, cfg.test_id)
      return `test ${cfg.test_id} dispatched`
    }

    case 'wait': {
      const cfg = step.step_config as WaitStepConfig
      const ms = waitMs(cfg)
      await db.from('automation_pending_executions').insert({
        automation_id: args.automation.id,
        user_id: args.automation.user_id,
        business_id: args.businessId,
        contact_id: args.contactId,
        log_id: args.logId,
        parent_step_id: args.parentStepId,
        branch: args.branch,
        next_step_position: step.position + 1,
        context: args.context,
        run_at: new Date(Date.now() + ms).toISOString(),
        status: 'pending',
      })
      return `waiting ${cfg.amount} ${cfg.unit}`
    }

    case 'add_tag': {
      const cfg = step.step_config as TagStepConfig
      if (!args.contactId || !cfg.tag_id) throw new Error('add_tag needs contact + tag_id')
      await db
        .from('contact_tags')
        .upsert(
          { contact_id: args.contactId, tag_id: cfg.tag_id },
          { onConflict: 'contact_id,tag_id', ignoreDuplicates: true },
        )
      return `tag ${cfg.tag_id} added`
    }

    case 'remove_tag': {
      const cfg = step.step_config as TagStepConfig
      if (!args.contactId || !cfg.tag_id) throw new Error('remove_tag needs contact + tag_id')
      await db
        .from('contact_tags')
        .delete()
        .eq('contact_id', args.contactId)
        .eq('tag_id', cfg.tag_id)
      return `tag ${cfg.tag_id} removed`
    }

    case 'assign_conversation': {
      const cfg = step.step_config as AssignConversationStepConfig
      if (!args.contactId) throw new Error('assign_conversation needs a contact')
      let agentId = cfg.agent_id
      if (cfg.mode === 'round_robin') {
        const { data: profiles } = await db
          .from('profiles')
          .select('user_id')
          .eq('user_id', args.automation.user_id)
          .limit(1)
        agentId = profiles?.[0]?.user_id
      }
      if (!agentId) return 'no agent resolved'
      await db
        .from('conversations')
        .update({ assigned_agent_id: agentId })
        .eq('user_id', args.automation.user_id)
        .eq('contact_id', args.contactId)
      return `assigned to ${agentId}`
    }

    case 'update_contact_field': {
      const cfg = step.step_config as UpdateContactFieldStepConfig
      if (!args.contactId) throw new Error('update_contact_field needs a contact')
      const allowed = new Set(['name', 'email', 'company'])
      if (!allowed.has(cfg.field)) {
        return `field ${cfg.field} not writable from automations`
      }
      await db
        .from('contacts')
        .update({ [cfg.field]: cfg.value, updated_at: new Date().toISOString() })
        .eq('id', args.contactId)
      return `${cfg.field} updated`
    }

    case 'create_deal': {
      const cfg = step.step_config as CreateDealStepConfig
      if (!cfg.pipeline_id || !cfg.stage_id) throw new Error('create_deal needs pipeline + stage')
      await db.from('deals').insert({
        user_id: args.automation.user_id,
        business_id: args.businessId,
        pipeline_id: cfg.pipeline_id,
        stage_id: cfg.stage_id,
        contact_id: args.contactId,
        title: interpolate(cfg.title, args),
        value: cfg.value ?? 0,
        status: 'open',
      })
      return 'deal created'
    }

    case 'send_webhook': {
      const cfg = step.step_config as SendWebhookStepConfig
      if (!cfg.url) throw new Error('send_webhook needs url')
      const body = cfg.body_template ? interpolate(cfg.body_template, args) : JSON.stringify(args.context)
      const res = await fetch(cfg.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(cfg.headers ?? {}) },
        body,
      })
      void (async () => {
        try {
          let parsedBody: unknown = null
          try {
            parsedBody = JSON.parse(body)
          } catch {
            parsedBody = { raw: body }
          }
          await logHttpEvent({
            userId: args.automation.user_id,
            direction: 'outgoing',
            service: 'send_webhook',
            endpoint: cfg.url,
            payload: parsedBody,
            headers: cfg.headers ?? null,
            statusCode: res.status,
            note: `automation:${args.automation.id}`,
          })
        } catch (e) {
          console.warn('[http_logs] failed to log outgoing webhook:', e)
        }
      })()
      if (!res.ok) throw new Error(`webhook returned ${res.status}`)
      return `webhook ${res.status}`
    }

    case 'assign_to_ai': {
      const cfg = step.step_config as AssignToAiStepConfig
      if (!args.contactId) throw new Error('assign_to_ai needs a contact')
      const conversationId = await resolveConversationId(args)

      const { data: conversation, error: conversationErr } = await db
        .from('conversations')
        .select('id, ai_enabled, human_takeover')
        .eq('id', conversationId)
        .eq('user_id', args.automation.user_id)
        .maybeSingle()
      if (conversationErr) throw new Error(`conversation lookup failed: ${conversationErr.message}`)
      if (!conversation) throw new Error('conversation not found')

      if (conversation.ai_enabled === false && !conversation.human_takeover) {
        await db
          .from('conversations')
          .update({ ai_enabled: true })
          .eq('id', conversationId)
      } else if (conversation.human_takeover) {
        return 'AI settings skipped: human takeover is active for this conversation'
      }

      const { data: aiSettings } = await db
        .from('ai_settings')
        .select('system_prompt, training_documents, groq_api_key, is_enabled, business_id')
        .eq('user_id', args.automation.user_id)
        .single()

      if (!aiSettings?.is_enabled) {
        if (cfg.enable_fallback_to_human) {
          return 'AI settings are disabled for this user; human takeover preserved'
        }
        throw new Error('AI settings are disabled for this user')
      }

      const { ai_schedule } = await getBusinessSettings(args.businessId)
      if (!isWithinAiSchedule(new Date(), ai_schedule)) {
        return 'Outside AI availability window; left for a human'
      }

      const { data: knowledge } = await db
        .from('business_knowledge')
        .select('title, content')
        .eq('business_id', aiSettings.business_id)
        .eq('is_active', true)
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

      // A per-business key is optional: generateGeminiResponse falls back to
      // the platform's global Gemini key, exactly like the inbound AI worker.
      // Hard-requiring the business key here made assign_to_ai fail for
      // businesses that rely on the platform key.
      const apiKey = aiSettings.groq_api_key ? decrypt(aiSettings.groq_api_key) : ''

      let systemInstruction = aiSettings?.system_prompt ?? 'You are a helpful customer service AI assistant.'
      if (aiSettings?.training_documents && aiSettings.training_documents.length > 0) {
        systemInstruction += `\n\nTraining context:\n${aiSettings.training_documents.join('\n\n')}`
      }
      if (knowledge && knowledge.length > 0) {
        systemInstruction += `\n\nDynamic Business Knowledge:\n${knowledge.map((item: any) => `[${item.title}]: ${item.content}`).join('\n')}`
      }

      // Inject spreadsheet info if Google Sheets is enabled
      const { data: sheetsInteg } = await db
        .from('business_integrations')
        .select('config, is_enabled')
        .eq('business_id', args.businessId)
        .eq('type', 'google_sheets')
        .maybeSingle();

      if (sheetsInteg?.is_enabled) {
        const { data: spreadsheets } = await db
          .from('business_spreadsheets')
          .select('name, description, reference_column, return_columns')
          .eq('business_id', args.businessId)
          .eq('is_enabled', true)
          .order('name');

        if (spreadsheets && spreadsheets.length > 0) {
          systemInstruction += `\n\nAVAILABLE SPREADSHEETS:\n`;
          spreadsheets.forEach((s: any, i: number) => {
            systemInstruction += `${i + 1}. "${s.name}"`;
            if (s.description) systemInstruction += ` — ${s.description}`;
            systemInstruction += `\n`;
          });
          systemInstruction += `\nWhen a customer asks for business data, determine which spreadsheet is most relevant and ask them for the reference value (e.g., Order ID, Student ID, Defect ID). Once they provide it, call search_business_data with:\n- "query": ONLY the value the customer gave (e.g., "1002", "DEF-1155") — no extra words or labels\n- "spreadsheet": the name of the spreadsheet to search (e.g., "Products")\n`;
        }
      }

      // AI↔tests integration (per-business switch). When enabled and the
      // business has active tests, the model sees them and can offer one via the
      // `start_test` tool. Offers are confirm-first — the model must never claim
      // a test started.
      const businessSettings = await getBusinessSettings(args.businessId)
      let hasAiTestOffers = false
      if (businessSettings.enable_ai_test_offers) {
        const { data: tests } = await db
          .from('tests')
          .select('id, title, description, mode, duration_minutes, is_entry')
          .eq('business_id', args.businessId)
          .eq('is_active', true)
          .order('title')
        if (tests && tests.length > 0) {
          hasAiTestOffers = true
          systemInstruction += `\nAVAILABLE TESTS (offer via the start_test tool):\n`;
          tests.forEach((t: any, i: number) => {
            let info = `"${t.title}" (id: ${t.id})`;
            if (t.description) info += ` — ${t.description}`;
            info +=
              t.is_entry
                ? ' [ENTRY screening — introductory questions route them to the right test]'
                : t.mode === 'test' && t.duration_minutes
                  ? ` [timed ${t.duration_minutes} min, once per phone number]`
                  : ` [${t.mode === 'practice' ? 'practice' : 'test'}]`;
            systemInstruction += `${i + 1}. ${info}\n`;
          });
          systemInstruction += `\nWhen a customer wants to take a test/quiz/exam/assessment, call start_test as follows:\n`;
          systemInstruction += `- They named a specific test (e.g. "the Science test")? Offer that test.\n`;
          systemInstruction += `- Otherwise, offer the ENTRY screening test above — but to the customer, refer to it simply as "the test" or "a quick test". NEVER call it "Entry Screening" or say "screening test" to the customer. Do NOT list the tests or ask which test the customer wants.\n`;
          systemInstruction += `- No entry test exists? Offer the single best-matching active test, or ask only if no clear single fit.\n`;
          systemInstruction += `NEVER start a test directly — always offer it via start_test, then confirm with the customer before it runs. Never ask "would you like to start the test?" in plain text without calling start_test in the same turn — the Start / Not now buttons only work after start_test. Keep confirmation simple: e.g. "I can offer you a quick test to help you get started. Would you like to start now?"\n`;
        }
      }

      const { data: messages } = await db
        .from('messages')
        .select('sender_type, content_text')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: false })
        .limit(15)

      const conversationHistory = (messages ?? [])
        .map((message) => {
          const role = (message.sender_type === 'customer' ? 'user' : 'model') as 'model' | 'user'
          return {
            role,
            parts: [{ text: String(message.content_text ?? '') }],
          }
        })
        .reverse()
        .filter((item) => item.parts[0].text.trim())

      const userMessage = String(args.context.message_text ?? (conversationHistory.slice(-1)[0]?.role === 'user' ? conversationHistory.slice(-1)[0]?.parts[0].text : '')).trim()
      if (!userMessage) throw new Error('assign_to_ai has no user message to generate from')

      // Gemini Context Caching (free-tier safe — skips when toggle OFF)
      let cachedContent: string | undefined
      try {
        cachedContent = (await getOrSetCache(args.businessId ?? args.automation.user_id, {
          systemInstruction,
          apiKey,
        })) ?? undefined
      } catch (err) {
        console.error('[engine] Cache lookup failed, falling back to uncached:', err)
      }

      // Credit gate: only charge when the AI actually produces a reply.
      const creditGate = await checkCredits(args.businessId, 'ai_chat')
      if (!creditGate.ok) {
        throw new Error(`Insufficient credits: have ${creditGate.remaining}, need ${creditGate.required}`)
      }

      try {
        const replyText = await generateGeminiResponse(
          userMessage,
          cachedContent ? '' : systemInstruction,
          conversationHistory.slice(0, -1),
          apiKey,
          args.businessId,
          cachedContent,
          {
            action: 'chat_response',
            metadata: {
              conversation_id: conversationId,
              contact_id: args.contactId,
              automation_id: args.automation.id,
            },
            ...(hasAiTestOffers ? { tools: ['search_business_data', 'start_test'] as const } : {}),
          },
        )

        const creditResult = await consumeCredits(args.businessId, 'ai_chat', {
          userId: args.automation.user_id,
          referenceId: conversationId,
          contactId: args.contactId,
          description: 'AI reply via assign-to-AI automation step',
          metadata: {
            automation_id: args.automation.id,
            contact_id: args.contactId,
          },
        })
        if (!creditResult.ok) {
          throw new Error(`Insufficient credits: ${creditResult.reason}`)
        }

        // Did the model just stage a test offer (start_test tool call)? If so,
        // deliver the confirmation question as WhatsApp buttons so the customer
        // can Start or decline without typing. handleTestReply consumes the
        // pending offer on their next message.
        const { data: pendingSession } = await db
          .from('user_sessions')
          .select('session_data')
          .eq('contact_id', args.contactId)
          .maybeSingle()
        const pendingOffer =
          ((pendingSession?.session_data as { stage?: string } | null | undefined)?.stage === 'confirm')

        if (pendingOffer) {
          const { whatsapp_message_id: offerMessageId } = await engineSendInteractive({
            userId: args.automation.user_id,
            conversationId,
            contactId: args.contactId,
            body: replyText,
            items: [
              { id: 'test:confirm', label: 'Start' },
              { id: 'test:cancel', label: 'Not Now' },
            ],
          })
          if (args.effects) args.effects.aiReplied = true
          return `AI test offer sent via Meta (${offerMessageId})`
        }

        const { whatsapp_message_id } = await engineSendText({
          userId: args.automation.user_id,
          conversationId,
          contactId: args.contactId,
          text: replyText,
        })

        if (args.effects) args.effects.aiReplied = true
        return `AI reply sent via Meta (${whatsapp_message_id})`
      } catch (err: any) {
        const errMsg = err instanceof Error ? err.message : String(err)
        await db.from('messages').insert({
          conversation_id: conversationId,
          sender_type: 'bot',
          content_type: 'text',
          content_text: `AI generation failed: ${errMsg}. Please respond manually.`,
          status: 'failed',
          is_ai_response: false,
          ai_handled: false,
        })
        if (cfg.enable_fallback_to_human) return 'AI generation failed; human takeover requested'
        throw err
      }
    }

    case 'close_conversation': {
      const conversationId = await resolveConversationId(args)
      await db
        .from('conversations')
        .update({ status: 'closed', updated_at: new Date().toISOString() })
        .eq('id', conversationId)
      return 'conversation closed'
    }

    case 'lookup_spreadsheet': {
      const cfg = step.step_config as LookupSpreadsheetStepConfig
      if (!cfg.sheet_name || !cfg.search_column || !cfg.search_value) {
        throw new Error('lookup_spreadsheet needs sheet_name, search_column, and search_value')
      }
      const searchValue = interpolate(cfg.search_value, args)

      // Paid-API rule: never run a Sheets query the business can't pay for.
      const creditGate = await checkCredits(args.businessId, 'spreadsheet_lookup')
      if (!creditGate.ok) {
        throw new Error(`Insufficient credits: have ${creditGate.remaining}, need ${creditGate.required}`)
      }

      const chargeLookup = async (): Promise<void> => {
        const credit = await consumeCredits(args.businessId, 'spreadsheet_lookup', {
          userId: args.automation.user_id,
          referenceId: args.context.conversation_id ?? undefined,
          contactId: args.contactId ?? null,
          description: 'lookup_spreadsheet automation step',
          metadata: {
            sheet_name: cfg.sheet_name,
            search_column: cfg.search_column,
            search_value: searchValue,
          },
        })
        if (!credit.ok) {
          throw new Error(`Insufficient credits: ${credit.reason}`)
        }
      }

      // Failed reads (not configured, not shared, missing column) throw before
      // any charge; only a lookup that actually read the sheet is billed.
      const senderPhone = await getContactPhone(args.contactId)
      const row = await lookupRow(args.businessId, cfg.sheet_name, cfg.search_column, searchValue, cfg.spreadsheet_id, senderPhone)

      await chargeLookup()
      if (!row) return `no row found for ${searchValue}`
      if (!args.context.vars) args.context.vars = {}
      // Column names in the mapping match headers case- and space-insensitively.
      const byName = new Map(Object.entries(row).map(([k, v]) => [normalizeCell(k), v]))
      for (const [colName, varName] of Object.entries(cfg.mapping || {})) {
        args.context.vars[varName] = byName.get(normalizeCell(colName)) || ''
      }
      return `found row for ${searchValue}, mapped ${Object.keys(cfg.mapping || {}).length} variables`
    }

    default:
      return `unknown step: ${step.step_type}`
  }
}

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

async function resolveConversationId(args: ExecuteArgs): Promise<string> {
  const fromCtx = args.context.conversation_id
  if (fromCtx) return fromCtx
  if (!args.contactId) throw new Error('cannot resolve conversation: no contact')
  const { data, error } = await supabaseAdmin()
    .from('conversations')
    .select('id')
    .eq('user_id', args.automation.user_id)
    .eq('contact_id', args.contactId)
    .maybeSingle()
  if (error) throw new Error(`conversation lookup failed: ${error.message}`)
  if (!data?.id) throw new Error('no conversation for contact')
  return data.id as string
}

function triggerMatches(automation: Automation, ctx: AutomationContext | undefined): boolean {
  if (automation.trigger_type !== 'keyword_match') return true
  const cfg = automation.trigger_config as KeywordMatchTriggerConfig
  if (!cfg?.keywords || cfg.keywords.length === 0) return false
  const text = (ctx?.message_text ?? '').toString()
  if (!text) return false
  const haystack = cfg.case_sensitive ? text : text.toLowerCase()
  return cfg.keywords.some((raw) => {
    const k = cfg.case_sensitive ? raw : raw.toLowerCase()
    return cfg.match_type === 'exact' ? haystack === k : haystack.includes(k)
  })
}

async function evaluateCondition(cfg: ConditionStepConfig, args: ExecuteArgs): Promise<boolean> {
  const db = supabaseAdmin()
  switch (cfg.subject) {
    case 'tag_presence': {
      if (!args.contactId || !cfg.operand) return false
      const { count } = await db
        .from('contact_tags')
        .select('id', { count: 'exact', head: true })
        .eq('contact_id', args.contactId)
        .eq('tag_id', cfg.operand)
      return (count ?? 0) > 0
    }
    case 'contact_field': {
      if (!args.contactId || !cfg.operand) return false
      const { data } = await db
        .from('contacts')
        .select(cfg.operand)
        .eq('id', args.contactId)
        .maybeSingle()
      const v = (data as Record<string, unknown> | null)?.[cfg.operand]
      if (cfg.operand === 'interaction_response') {
          // Special case for interaction response variable
          const ir = args.context.vars?.interaction_response
          return ir != null && String(ir) === String(cfg.value ?? '')
      }
      return v != null && String(v) === String(cfg.value ?? '')
    }
    case 'message_content': {
      const text = (args.context.message_text ?? '').toString()
      return text.toLowerCase().includes((cfg.value ?? '').toLowerCase())
    }
    case 'time_of_day': {
      const [from, to] = (cfg.operand ?? '').split('-')
      if (!from || !to) return false
      const now = new Date()
      const mins = now.getHours() * 60 + now.getMinutes()
      const parse = (s: string) => {
        const [h, m] = s.split(':').map(Number)
        return (h || 0) * 60 + (m || 0)
      }
      const f = parse(from)
      const t = parse(to)
      return f <= t ? mins >= f && mins < t : mins >= f || mins < t
    }
    default:
      return false
  }
}

function waitMs(cfg: WaitStepConfig): number {
  const unitMs = cfg.unit === 'days' ? 86_400_000 : cfg.unit === 'hours' ? 3_600_000 : 60_000
  return Math.max(1_000, cfg.amount * unitMs)
}

function interpolate(s: string, args: ExecuteArgs): string {
  return s.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key) => {
    const [ns, prop] = String(key).split('.')
    if (ns === 'message' && prop === 'text') return String(args.context.message_text ?? '')
    if (ns === 'vars' && prop) return String(args.context.vars?.[prop] ?? '')
    if (ns === 'contact' && prop === 'name') return String(args.context.contact?.name ?? '')
    if (ns === 'contact' && prop === 'phone') return String(args.context.contact?.phone ?? '')
    return ''
  })
}

async function appendResults(
  logId: string | null,
  newItems: AutomationLogStepResult[],
  status: 'success' | 'partial' | 'failed' | null,
  errorMessage: string | null,
) {
  if (!logId) return
  const db = supabaseAdmin()
  const { data: existing } = await db
    .from('automation_logs')
    .select('steps_executed, status')
    .eq('id', logId)
    .single()
  const merged = [
    ...((existing?.steps_executed as AutomationLogStepResult[] | undefined) ?? []),
    ...newItems,
  ]
  const update: Record<string, unknown> = { steps_executed: merged }
  if (status !== null) update.status = status
  if (errorMessage) update.error_message = errorMessage
  await db.from('automation_logs').update(update).eq('id', logId)
}

async function finalizeLog(
  logId: string | null,
  status: 'success' | 'partial' | 'failed',
  errorMessage: string | null,
) {
  if (!logId) return
  await supabaseAdmin()
    .from('automation_logs')
    .update({ status, error_message: errorMessage })
    .eq('id', logId)
}

async function markPending(id: string, status: 'done' | 'failed') {
  await supabaseAdmin()
    .from('automation_pending_executions')
    .update({ status })
    .eq('id', id)
}
