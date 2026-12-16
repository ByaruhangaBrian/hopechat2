import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decrypt } from '@/lib/whatsapp/encryption'
import { checkTemplate, explainRejection, toMetaComponents, toTemplateName, type TemplateDraft } from '@/lib/whatsapp/template-rules'

const META_API_BASE = 'https://graph.facebook.com/v21.0'

/**
 * Create a WhatsApp template and submit it to Meta for approval in one step.
 * Before, "New template" only saved a local draft and owners had to recreate
 * it in WhatsApp Manager. The rules are checked first so most rejections are
 * explained before Meta sees the template.
 */
export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase.from('profiles').select('business_id').eq('user_id', user.id).single()
  if (!profile?.business_id) return NextResponse.json({ error: 'Business not found' }, { status: 400 })

  const body = await req.json().catch(() => ({}))
  const draft: TemplateDraft = {
    name: toTemplateName(String(body.name || '')),
    language: String(body.language || '').trim(),
    category: body.category === 'Utility' ? 'Utility' : 'Marketing',
    headerText: String(body.header_text || ''),
    body: String(body.body_text || ''),
    footer: String(body.footer_text || ''),
    samples: Array.isArray(body.samples) ? body.samples.map((s: unknown) => String(s ?? '')) : [],
  }
  const problems = checkTemplate(draft)
  if (problems.length) return NextResponse.json({ error: problems[0], problems }, { status: 400 })

  const { data: config } = await supabase.from('whatsapp_config').select('*').maybeSingle()
  if (!config?.waba_id || !config.access_token) {
    return NextResponse.json(
      { error: 'Connect your WhatsApp number first (Settings → WhatsApp). Templates are sent to Meta for approval through it.' },
      { status: 400 },
    )
  }

  let accessToken: string
  try {
    accessToken = decrypt(config.access_token)
  } catch {
    return NextResponse.json({ error: 'Your WhatsApp connection needs to be re-entered in Settings → WhatsApp.' }, { status: 400 })
  }

  const metaRes = await fetch(`${META_API_BASE}/${config.waba_id}/message_templates`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: draft.name,
      language: draft.language,
      category: draft.category.toUpperCase(),
      components: toMetaComponents(draft),
    }),
  })
  const meta = await metaRes.json().catch(() => ({}))
  if (!metaRes.ok) {
    const msg: string = meta?.error?.error_user_msg || meta?.error?.message || `Meta returned an error (${metaRes.status}).`
    const friendly = /already exists|same name/i.test(msg)
      ? `A template called “${draft.name}” already exists in this language. Choose another name.`
      : msg
    return NextResponse.json({ error: friendly }, { status: 400 })
  }

  const metaStatus = String(meta.status || 'PENDING').toUpperCase()
  const status = metaStatus === 'APPROVED' ? 'Approved' : metaStatus === 'REJECTED' ? 'Rejected' : 'Pending'
  const row: Record<string, unknown> = {
    user_id: user.id,
    business_id: profile.business_id,
    name: draft.name,
    category: draft.category,
    language: draft.language,
    header_type: draft.headerText?.trim() ? 'text' : null,
    header_content: draft.headerText?.trim() || null,
    body_text: draft.body.trim(),
    footer_text: draft.footer?.trim() || null,
    status,
  }
  if (status === 'Rejected') row.rejected_reason = explainRejection(meta.rejected_reason)

  let { error } = await supabase.from('message_templates').insert(row)
  if (error && 'rejected_reason' in row) {
    // Before migration 074 the column doesn't exist; save without it.
    delete row.rejected_reason
    ;({ error } = await supabase.from('message_templates').insert(row))
  }
  if (error) {
    console.error('[templates] saved on Meta but local insert failed:', error.message)
    return NextResponse.json({ error: 'Sent to Meta, but saving here failed. Press “Sync from Meta” to bring it in.' }, { status: 500 })
  }

  return NextResponse.json({ status, name: draft.name })
}
