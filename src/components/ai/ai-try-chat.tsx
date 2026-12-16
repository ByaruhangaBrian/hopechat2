'use client';

import { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, RotateCcw, Send, UserRound, Hand } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  escalated?: boolean;
}

const STARTERS = [
  'What are your opening hours?',
  'How much does it cost?',
  'Where are you located?',
  'I want to speak to a person',
];

/**
 * "Try your assistant": chat with the AI exactly as customers would, using
 * the saved settings, knowledge and spreadsheets. Nothing is sent on
 * WhatsApp. Each reply uses one AI credit, like a real one.
 */
export function AiTryChat() {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [aiOff, setAiOff] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns, sending]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || sending) return;
    const next = [...turns, { role: 'user' as const, text: message }];
    setTurns(next);
    setDraft('');
    setError('');
    setSending(true);
    try {
      const res = await fetch('/api/ai-settings/try', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.map(({ role, text }) => ({ role, text })) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || (res.status === 429 ? 'Slow down a little, then try again.' : 'The assistant didn’t answer.'));
      setAiOff(data.ai_enabled === false);
      setTurns([...next, { role: 'assistant', text: data.reply || '(no reply)', escalated: !!data.escalated }]);
    } catch (err: any) {
      setError(err.message);
      setTurns(turns);
      setDraft(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle>Try your assistant</CardTitle>
          <CardDescription>
            Ask what your customers would ask. It answers with your saved settings, knowledge and spreadsheets.
            Nothing is sent on WhatsApp. Each reply uses 1 credit, like a real one.
          </CardDescription>
        </div>
        {turns.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => { setTurns([]); setError(''); }} className="shrink-0 gap-1.5">
            <RotateCcw className="size-3.5" /> Start over
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {aiOff && (
          <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            This is how your assistant would answer, but it is switched off, so customers won’t get these replies yet.
            Turn it on in the Configuration tab.
          </p>
        )}

        <div className="min-h-64 max-h-[28rem] overflow-y-auto rounded-xl border border-border bg-muted/30 p-3 space-y-3" aria-live="polite">
          {turns.length === 0 && !sending && (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <Bot className="size-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">Start with a question a customer might send:</p>
              <div className="flex flex-wrap justify-center gap-2">
                {STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-full border border-border bg-background px-3 py-1.5 text-xs text-foreground hover:border-primary/50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {turns.map((t, i) => (
            <div key={i} className={cn('flex gap-2', t.role === 'user' ? 'justify-end' : 'justify-start')}>
              {t.role === 'assistant' && <Bot className="mt-1 size-4 shrink-0 text-primary" aria-hidden />}
              <div className="max-w-[80%] space-y-1">
                <div
                  className={cn(
                    'whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm',
                    t.role === 'user' ? 'bg-primary text-primary-foreground rounded-br-sm' : 'bg-background border border-border text-foreground rounded-bl-sm',
                  )}
                >
                  {t.text}
                </div>
                {t.escalated && (
                  <p className="flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
                    <Hand className="size-3" /> Here the chat would be handed to your team, and the AI would stop replying.
                  </p>
                )}
              </div>
              {t.role === 'user' && <UserRound className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Your assistant is typing…
            </div>
          )}
          <div ref={endRef} />
        </div>

        {error && <p className="text-xs text-destructive">{error}</p>}

        <div className="flex gap-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send(draft);
              }
            }}
            placeholder="Type a message as a customer…"
            aria-label="Message to your assistant"
            className="min-h-11 resize-none bg-muted border-border text-foreground"
            rows={1}
            maxLength={1000}
          />
          <Button onClick={() => send(draft)} disabled={sending || !draft.trim()} className="shrink-0 self-end" aria-label="Send">
            <Send className="size-4" />
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground/70">
          Not the answer you want? Add the right information in the Knowledge Base tab, or change how it should behave in Configuration, then ask again.
        </p>
      </CardContent>
    </Card>
  );
}
