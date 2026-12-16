'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wand2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { getErrorMessage, getResponseErrorMessage } from '@/lib/utils';

interface AiSettingsPayload {
    system_prompt: string;
    training_documents: string[];
    is_enabled: boolean;
}

const DEFAULT_PROMPT = 'You are a helpful customer service AI assistant.';

const TONES = {
    friendly: 'Be warm and friendly, like a helpful member of staff.',
    professional: 'Be polite and professional.',
    short: 'Keep replies short and to the point.',
} as const;
type Tone = keyof typeof TONES;

/** Turns the plain "Help me write it" answers into the assistant's instructions. */
function composePrompt(a: { business: string; about: string; tone: Tone; languages: boolean; never: string; handover: string }): string {
    const lines = [
        `You are the WhatsApp assistant for ${a.business.trim() || 'our business'}.`,
        a.about.trim() && `About us: ${a.about.trim()}`,
        TONES[a.tone],
        a.languages ? "Reply in the same language the customer writes in." : 'Reply in English.',
        'Only answer from the information you have been given. If you are not sure, say so and offer to connect the customer to a person — never make up prices, dates or policies.',
        a.never.trim() && `Never: ${a.never.trim()}`,
        a.handover.trim() && `Hand the chat to a person when: ${a.handover.trim()}`,
    ];
    return lines.filter(Boolean).join('\n');
}

export function AiConfig() {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [isEnabled, setIsEnabled] = useState(false);
    const [systemPrompt, setSystemPrompt] = useState(DEFAULT_PROMPT);
    const [trainingDocuments, setTrainingDocuments] = useState('');
    const router = useRouter();
    const [showHelper, setShowHelper] = useState(false);
    const [helper, setHelper] = useState({ business: '', about: '', tone: 'friendly' as Tone, languages: true, never: '', handover: '' });

    const fetchSettings = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/ai-settings');
            const payload = await res.json();
            if (!res.ok) {
                throw new Error(payload.error || 'Failed to load AI settings');
            }

            const settings = payload.settings ?? {};
            setIsEnabled(Boolean(settings.is_enabled));
            setSystemPrompt(settings.system_prompt || DEFAULT_PROMPT);
            setTrainingDocuments((settings.training_documents ?? []).join('\n\n---\n\n'));
        } catch (err) {
            console.error('[AI Settings] fetch failed:', err);
            toast.error('Unable to load AI settings');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSettings();
    }, [fetchSettings]);

    const handleSave = useCallback(async () => {
        const docs = trainingDocuments
            .split(/^\s*---\s*$/m)
            .map((doc) => doc.trim())
            .filter(Boolean);

        const payload: AiSettingsPayload = {
            system_prompt: systemPrompt.trim() || DEFAULT_PROMPT,
            training_documents: docs,
            is_enabled: isEnabled,
        };

        try {
            setSaving(true);
            const res = await fetch('/api/ai-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!res.ok) {
                const message = await getResponseErrorMessage(res, 'Failed to save AI settings');
                toast.error(message);
                return;
            }
            toast.success('Saved. Try a few questions to check the answers.', {
                action: { label: 'Try it', onClick: () => router.push('/ai?tab=try') },
            });
            await fetchSettings();
        } catch (err) {
            console.error('[AI Settings] save failed:', err);
            toast.error(getErrorMessage(err, 'Failed to save AI settings'));
        } finally {
            setSaving(false);
        }
    }, [fetchSettings, isEnabled, systemPrompt, trainingDocuments, router]);

    const applyHelper = () => {
        const custom = systemPrompt.trim() && systemPrompt.trim() !== DEFAULT_PROMPT;
        if (custom && !window.confirm('Replace your current instructions with the new ones?')) return;
        setSystemPrompt(composePrompt(helper));
        setShowHelper(false);
        toast.success('Instructions written. Check them, then save.');
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>AI Assistant</CardTitle>
                <CardDescription>
                    Your assistant answers customers on WhatsApp. Tell it about your business and how to behave, then save and try it.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-center">
                    <Label htmlFor="ai-enabled">Assistant on</Label>
                    <div className="flex items-center gap-3">
                        <Switch
                            id="ai-enabled"
                            checked={isEnabled}
                            onCheckedChange={setIsEnabled}
                        />
                        <span className="text-sm text-muted-foreground">
                            When on, the assistant replies to customers on WhatsApp. Your team can take over any chat.
                        </span>
                    </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-start">
                    <Label htmlFor="system-prompt">How it should behave</Label>
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-muted-foreground">
                                Who it works for, its tone, and what it must never do. Not sure what to write?
                            </p>
                            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setShowHelper((v) => !v)}>
                                <Wand2 className="size-3.5" /> Help me write it
                            </Button>
                        </div>
                        {showHelper && (
                            <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-3">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="space-y-1">
                                        <Label htmlFor="h-business" className="text-xs">Business name</Label>
                                        <Input id="h-business" value={helper.business} onChange={(e) => setHelper({ ...helper, business: e.target.value })} placeholder="e.g. Hope Secondary School" />
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="h-about" className="text-xs">What you do, in one line</Label>
                                        <Input id="h-about" value={helper.about} onChange={(e) => setHelper({ ...helper, about: e.target.value })} placeholder="e.g. Day and boarding school in Mukono, S1–S6" />
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <span className="text-xs font-medium">Tone</span>
                                    <div className="flex flex-wrap gap-1.5">
                                        {([['friendly', 'Friendly'], ['professional', 'Professional'], ['short', 'Short and direct']] as const).map(([v, label]) => (
                                            <button
                                                key={v}
                                                type="button"
                                                aria-pressed={helper.tone === v}
                                                onClick={() => setHelper({ ...helper, tone: v })}
                                                className={`rounded-full border px-3 py-1 text-xs ${helper.tone === v ? 'border-transparent bg-primary text-primary-foreground' : 'border-border bg-background'}`}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <label className="flex items-center gap-2 text-xs">
                                    <input type="checkbox" checked={helper.languages} onChange={(e) => setHelper({ ...helper, languages: e.target.checked })} />
                                    Reply in the customer’s language (e.g. Luganda, Swahili)
                                </label>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="space-y-1">
                                        <Label htmlFor="h-never" className="text-xs">It must never… <span className="text-muted-foreground">(optional)</span></Label>
                                        <Input id="h-never" value={helper.never} onChange={(e) => setHelper({ ...helper, never: e.target.value })} placeholder="e.g. promise discounts or share staff numbers" />
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="h-handover" className="text-xs">Pass to a person when… <span className="text-muted-foreground">(optional)</span></Label>
                                        <Input id="h-handover" value={helper.handover} onChange={(e) => setHelper({ ...helper, handover: e.target.value })} placeholder="e.g. someone complains or asks about a refund" />
                                    </div>
                                </div>
                                <div className="flex justify-end gap-2">
                                    <Button type="button" variant="ghost" size="sm" onClick={() => setShowHelper(false)}>Cancel</Button>
                                    <Button type="button" size="sm" onClick={applyHelper}>Write my instructions</Button>
                                </div>
                            </div>
                        )}
                        <Textarea
                            id="system-prompt"
                            value={systemPrompt}
                            onChange={(e) => setSystemPrompt(e.target.value)}
                            placeholder={DEFAULT_PROMPT}
                            className="min-h-[140px] bg-muted border-border text-foreground"
                        />
                    </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-start">
                    <Label htmlFor="training-documents">What it should know</Label>
                    <div className="space-y-2">
                        <Textarea
                            id="training-documents"
                            value={trainingDocuments}
                            onChange={(e) => setTrainingDocuments(e.target.value)}
                            placeholder={'Paste your prices, opening hours, location, fees, policies…\n\n---\n\nUse a line with --- to start a new topic.'}
                            className="min-h-[140px] bg-muted border-border text-foreground"
                        />
                        <p className="text-xs text-muted-foreground/60">
                            Paste anything customers ask about. Put <strong>---</strong> on its own line between topics. For short facts you update often (today’s prices, events), use the Knowledge Base tab.
                        </p>
                    </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-sm text-muted-foreground/60">
                        {loading ? 'Loading…' : isEnabled ? 'The assistant is on.' : 'The assistant is off: customers get no AI replies.'}
                    </div>
                    <Button
                        onClick={handleSave}
                        disabled={loading || saving}
                    >
                        {saving ? 'Saving…' : 'Save'}
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}

