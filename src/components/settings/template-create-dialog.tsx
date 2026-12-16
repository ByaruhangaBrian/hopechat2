'use client';

import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, CheckCircle2, Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  TEMPLATE_BODY_MAX,
  TEMPLATE_LANGUAGES,
  checkTemplate,
  fillSamples,
  findVariables,
  nextVariable,
  toTemplateName,
  type TemplateCategory,
} from '@/lib/whatsapp/template-rules';
import { cn } from '@/lib/utils';

const CATEGORY_HELP: Record<TemplateCategory, string> = {
  Marketing: 'Offers, news, invitations, reminders to come back.',
  Utility: 'Updates about something the customer already did: receipts, fee balances, appointment reminders.',
};

/**
 * New template, sent straight to Meta for approval. Everything Meta would
 * reject for is checked as the owner types, with a WhatsApp-style preview.
 */
export function TemplateCreateDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (v: boolean) => void; onCreated: () => void }) {
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('Marketing');
  const [language, setLanguage] = useState('en_US');
  const [headerText, setHeaderText] = useState('');
  const [body, setBody] = useState('');
  const [footer, setFooter] = useState('');
  const [samples, setSamples] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const name = toTemplateName(label);
  const vars = useMemo(() => findVariables(body).sort((a, b) => a - b), [body]);
  const draft = { name, language, category, headerText, body, footer, samples };
  const problems = checkTemplate(draft);

  const reset = () => {
    setLabel(''); setCategory('Marketing'); setLanguage('en_US'); setHeaderText(''); setBody(''); setFooter(''); setSamples([]); setTouched(false);
  };

  const insertBlank = (sample = '') => {
    const n = nextVariable(body);
    const token = `{{${n}}}`;
    const el = bodyRef.current;
    const at = el ? el.selectionStart : body.length;
    const before = body.slice(0, at);
    const after = body.slice(at);
    const pad = before && !/\s$/.test(before) ? ' ' : '';
    setBody(`${before}${pad}${token}${after}`);
    setSamples((s) => { const next = [...s]; next[n - 1] = next[n - 1] || sample; return next; });
    requestAnimationFrame(() => {
      el?.focus();
      const pos = before.length + pad.length + token.length;
      el?.setSelectionRange(pos, pos);
    });
  };

  const submit = async () => {
    setTouched(true);
    if (problems.length) return;
    setSaving(true);
    try {
      const res = await fetch('/api/whatsapp/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, language, category, header_text: headerText, body_text: body, footer_text: footer, samples }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send the template to Meta');
      toast.success(
        data.status === 'Approved'
          ? 'Approved by Meta. You can use it in broadcasts now.'
          : data.status === 'Rejected'
            ? 'Meta rejected it. See the reason on the template.'
            : 'Sent to Meta for review. It usually takes a few minutes, sometimes up to 24 hours.',
      );
      reset();
      onOpenChange(false);
      onCreated();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const langKnown = TEMPLATE_LANGUAGES.some((l) => l.code === language);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">New message template</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            WhatsApp needs an approved template to message customers first (broadcasts, reminders). We send it to Meta for review when you save.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 md:grid-cols-[1fr_17rem]">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-muted-foreground">Template name</Label>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Fees reminder" className="bg-muted border-border" />
              <p className="text-[11px] text-muted-foreground/70">
                {name ? <>Saved as <code className="font-mono">{name}</code> (Meta only allows lowercase and underscores).</> : 'Only you see this name.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-muted-foreground">What kind of message?</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {(['Marketing', 'Utility'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={cn('rounded-xl border p-2.5 text-left', category === c ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40')}
                  >
                    <p className="text-sm font-semibold text-foreground">{c === 'Utility' ? 'Update / reminder' : 'Marketing'}</p>
                    <p className="text-[11px] text-muted-foreground">{CATEGORY_HELP[c]}</p>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground/70">Pick the honest one: Meta rejects promotions sent as updates.</p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-muted-foreground">Language of the message</Label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-muted px-2 text-sm text-foreground"
              >
                {!langKnown && <option value={language}>{language}</option>}
                {TEMPLATE_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-muted-foreground">Title <span className="text-muted-foreground/50">(optional, bold line at the top)</span></Label>
              <Input value={headerText} onChange={(e) => setHeaderText(e.target.value)} maxLength={60} placeholder="e.g. Fees reminder" className="bg-muted border-border" />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-muted-foreground">Message</Label>
                <div className="flex gap-1.5">
                  <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => insertBlank('Sarah')}>
                    <Plus className="size-3" /> Customer’s name
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => insertBlank()}>
                    <Plus className="size-3" /> Blank to fill in
                  </Button>
                </div>
              </div>
              <Textarea
                ref={bodyRef}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={5}
                maxLength={TEMPLATE_BODY_MAX}
                placeholder="Hello {{1}}, your fees balance for Term 3 is {{2}}. Please pay by Friday. Thank you."
                className="bg-muted border-border resize-y"
              />
              <p className="text-[11px] text-muted-foreground/70">
                Blanks like {'{{1}}'} are filled in for each person when you send a broadcast. {body.length}/{TEMPLATE_BODY_MAX}
              </p>
            </div>

            {vars.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-border bg-muted/30 p-3">
                <p className="text-xs font-semibold text-foreground">Example for each blank <span className="font-normal text-muted-foreground">(Meta reviews the message with these)</span></p>
                {vars.map((n) => (
                  <div key={n} className="flex items-center gap-2">
                    <code className="w-12 shrink-0 font-mono text-xs text-muted-foreground">{`{{${n}}}`}</code>
                    <Input
                      value={samples[n - 1] || ''}
                      onChange={(e) => setSamples((s) => { const next = [...s]; next[n - 1] = e.target.value; return next; })}
                      placeholder={n === 1 ? 'e.g. Sarah' : 'e.g. UGX 450,000'}
                      className="h-8 bg-background border-border text-sm"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-muted-foreground">Footer <span className="text-muted-foreground/50">(optional, small grey line)</span></Label>
              <Input value={footer} onChange={(e) => setFooter(e.target.value)} maxLength={60} placeholder="e.g. Hope Secondary School" className="bg-muted border-border" />
            </div>
          </div>

          {/* Preview + checks */}
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#e5ddd5] dark:bg-[#0b141a] p-3">
              <p className="mb-2 text-center text-[10px] font-medium text-black/50 dark:text-white/50">Preview</p>
              <div className="rounded-lg rounded-tl-none bg-white dark:bg-[#202c33] p-2.5 text-[13px] text-black dark:text-white shadow-sm space-y-1">
                {headerText.trim() && <p className="font-bold">{headerText}</p>}
                <p className="whitespace-pre-wrap break-words">{body.trim() ? fillSamples(body, samples) : <span className="text-black/40 dark:text-white/40">Your message appears here</span>}</p>
                {footer.trim() && <p className="text-[11px] text-black/45 dark:text-white/45">{footer}</p>}
              </div>
            </div>
            {problems.length === 0 ? (
              <p className="flex items-start gap-1.5 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" /> Looks good. Ready to send to Meta.
              </p>
            ) : (
              (touched || body.trim()) && (
                <ul className="space-y-1">
                  {problems.map((p) => (
                    <li key={p} className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                      <AlertCircle className="mt-0.5 size-3.5 shrink-0" /> {p}
                    </li>
                  ))}
                </ul>
              )
            )}
          </div>
        </div>

        <DialogFooter className="bg-card border-border">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? <><Loader2 className="size-4 animate-spin" /> Sending…</> : 'Send to Meta for approval'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
