"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Clock, GraduationCap, Loader2, Repeat } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Test } from "@/types";
import {
  ANY_CLASS,
  cellLabel,
  cellOf,
  rulesFor,
  type Cell,
  type ScreeningConfig,
} from "@/lib/tests/screening";
import { QuestionEditor } from "@/components/tests/question-editor";
import { WhatsAppQuestionPreview } from "@/components/tests/whatsapp-preview";

const STEPS = ["Basics", "Questions", "Preview", "Go live"] as const;
const NONE = "__none";

type Basics = {
  title: string;
  titleTouched: boolean;
  cls: string;
  subject: string;
  mode: "practice" | "test";
  duration: number;
  passMark: number;
  startMessage: string;
  shuffle: boolean;
};

function autoTitle(b: Pick<Basics, "cls" | "subject" | "mode">): string {
  const parts = [b.cls !== NONE && b.cls !== ANY_CLASS ? b.cls : "", b.subject !== NONE ? b.subject : ""].filter(Boolean);
  const kind = b.mode === "test" ? "Test" : "Practice";
  return parts.length ? `${parts.join(" ")} ${kind}` : "";
}

export function TestWizard({
  open,
  testId: initialId,
  preset,
  screening,
  tests,
  onClose,
  onChanged,
}: {
  open: boolean;
  testId: string | null;
  preset: Cell | null;
  screening: ScreeningConfig;
  tests: Test[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [testId, setTestId] = useState<string | null>(initialId);
  const [test, setTest] = useState<Test | null>(null);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [b, setB] = useState<Basics>(() => blankBasics(preset, screening));

  const load = useCallback(async (id: string) => {
    const res = await fetch(`/api/tests/${id}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    const t = (data.test ?? null) as Test | null;
    setTest(t);
    return t;
  }, []);

  // Reset when the wizard opens for a different test.
  useEffect(() => {
    if (!open) return;
    setTestId(initialId);
    setStep(initialId ? 1 : 0);
    setTest(null);
    setB(blankBasics(preset, screening));
    if (initialId) {
      load(initialId).then((t) => {
        if (!t) return;
        const cell = cellOf(t, screening);
        setB({
          title: t.title,
          titleTouched: true,
          cls: cell ? cell.cls : NONE,
          subject: cell ? cell.subject : NONE,
          mode: t.mode,
          duration: t.duration_minutes ?? 30,
          passMark: t.pass_mark ?? 0,
          startMessage: t.start_message ?? "",
          shuffle: !!t.shuffle,
        });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialId]);

  const cell: Cell | null =
    b.subject !== NONE && (screening.classType === "text" || b.cls !== NONE)
      ? { cls: screening.classType === "text" ? ANY_CLASS : b.cls, subject: b.subject }
      : null;

  const clash = useMemo(() => {
    if (!cell) return null;
    return (
      tests.find((t) => t.id !== testId && !t.is_entry && t.is_active && JSON.stringify(cellOf(t, screening)) === JSON.stringify(cell)) ??
      null
    );
  }, [cell, tests, testId, screening]);

  const questions = test?.questions ?? [];
  const unanswered = questions.filter((q) => !q.correct_answer).length;

  async function saveBasics(): Promise<boolean> {
    const title = (b.titleTouched ? b.title : autoTitle(b) || b.title).trim();
    if (!title) {
      toast.error("Give the test a name");
      return false;
    }
    if (b.mode === "test" && !(b.duration > 0)) {
      toast.error("Set how many minutes the test lasts");
      return false;
    }
    const payload = {
      title,
      mode: b.mode,
      duration_minutes: b.mode === "test" ? b.duration : null,
      pass_mark: b.passMark,
      start_message: b.startMessage || null,
      shuffle: b.shuffle,
      route_rules: rulesFor(screening, cell),
      ...(testId ? {} : { is_active: false, is_entry: false, intro_fields: [] }),
    };
    setSaving(true);
    try {
      const res = await fetch(testId ? `/api/tests/${testId}` : "/api/tests", {
        method: testId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not save");
        return false;
      }
      const id = testId ?? data.test?.id;
      setTestId(id);
      setB((x) => ({ ...x, title }));
      await load(id);
      onChanged();
      return true;
    } finally {
      setSaving(false);
    }
  }

  async function setActive(active: boolean) {
    if (!testId) return;
    if (active && questions.length === 0) return toast.error("Add at least one question first");
    const res = await fetch(`/api/tests/${testId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: active }),
    });
    if (!res.ok) return toast.error("Could not change the status");
    await load(testId);
    onChanged();
    toast.success(active ? "The test is live" : "The test is now a draft");
  }

  async function next() {
    if (step === 0 && !(await saveBasics())) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[92vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="border-b px-5 pt-5 pb-4">
          <DialogTitle className="app-title text-lg">
            {testId ? b.title || "Edit test" : "New test"}
          </DialogTitle>
          <ol className="mt-3 flex flex-wrap gap-1.5">
            {STEPS.map((label, i) => (
              <li key={label}>
                <button
                  type="button"
                  disabled={!testId && i > 0}
                  onClick={async () => {
                    if (step === 0 && i > 0 && !(await saveBasics())) return;
                    setStep(i);
                  }}
                  className={cn(
                    "flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                    step === i ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="flex size-4 items-center justify-center rounded-full bg-background/25 text-[10px]">
                    {i < step ? <Check className="size-3" /> : i + 1}
                  </span>
                  {label}
                </button>
              </li>
            ))}
          </ol>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {step === 0 && (
            <div className="space-y-5">
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Who is it for?</h3>
                <p className="text-xs text-muted-foreground">
                  Students who pick this class and subject in the screening are sent straight to this test.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {screening.classType === "choice" && (
                    <div className="space-y-1">
                      <label className="text-xs font-medium">Class</label>
                      <Select value={b.cls} onValueChange={(v) => setB((x) => ({ ...x, cls: String(v) }))}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Choose a class" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>Not in screening</SelectItem>
                          {screening.classes.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Subject</label>
                    <Select value={b.subject} onValueChange={(v) => setB((x) => ({ ...x, subject: String(v) }))}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose a subject" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>Not in screening</SelectItem>
                        {screening.subjects.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {screening.subjects.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Add classes and subjects in the screening card first, or keep this test outside the screening (send it
                    by keyword, automation or the AI).
                  </p>
                )}
                {!cell && (b.cls !== NONE || b.subject !== NONE) && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">Choose both a class and a subject to route students here.</p>
                )}
                {clash && (
                  <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="mt-px size-3.5 shrink-0" />
                    {cellLabel(cell)} already has “{clash.title}” live. Make one of them a draft so students land on the right one.
                  </p>
                )}
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold">What kind of test?</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ModeCard
                    active={b.mode === "practice"}
                    icon={Repeat}
                    title="Practice"
                    text="Students see right or wrong, and the explanation, after every answer. They can retake it."
                    onClick={() => setB((x) => ({ ...x, mode: "practice" }))}
                  />
                  <ModeCard
                    active={b.mode === "test"}
                    icon={Clock}
                    title="Timed test"
                    text="Answers stay hidden until the end. A time limit applies, and each phone number gets one attempt."
                    onClick={() => setB((x) => ({ ...x, mode: "test", duration: x.duration || 30 }))}
                  />
                </div>
              </section>

              <section className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-3">
                  <label className="text-xs font-medium" htmlFor="wiz-title">
                    Name
                  </label>
                  <Input
                    id="wiz-title"
                    value={b.titleTouched ? b.title : autoTitle(b) || b.title}
                    onChange={(e) => setB((x) => ({ ...x, title: e.target.value, titleTouched: true }))}
                    placeholder="e.g. S6 Maths Practice"
                  />
                </div>
                {b.mode === "test" && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium" htmlFor="wiz-min">
                      Time limit (minutes)
                    </label>
                    <Input
                      id="wiz-min"
                      type="number"
                      min={1}
                      value={b.duration || ""}
                      onChange={(e) => setB((x) => ({ ...x, duration: Number(e.target.value) || 0 }))}
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-xs font-medium" htmlFor="wiz-pass">
                    Pass mark (%)
                  </label>
                  <Input
                    id="wiz-pass"
                    type="number"
                    min={0}
                    max={100}
                    value={b.passMark}
                    onChange={(e) =>
                      setB((x) => ({ ...x, passMark: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }))
                    }
                  />
                </div>
                <div className="flex items-end gap-2 pb-2">
                  <Switch checked={b.shuffle} onCheckedChange={(v) => setB((x) => ({ ...x, shuffle: v }))} />
                  <span className="text-xs">Shuffle question order</span>
                </div>
                <div className="space-y-1 sm:col-span-3">
                  <label className="text-xs font-medium" htmlFor="wiz-start">
                    Welcome message <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <Textarea
                    id="wiz-start"
                    value={b.startMessage}
                    onChange={(e) => setB((x) => ({ ...x, startMessage: e.target.value }))}
                    placeholder="e.g. 20 questions on algebra. Good luck!"
                    className="min-h-14"
                  />
                </div>
              </section>
            </div>
          )}

          {step === 1 && testId && (
            <QuestionEditor testId={testId} questions={questions} refresh={async () => void (await load(testId))} />
          )}

          {step === 2 && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                This is how each question looks on a student’s WhatsApp.
              </p>
              {questions.length === 0 ? (
                <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                  No questions yet.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {questions
                    .slice()
                    .sort((x, y) => (x.position ?? 0) - (y.position ?? 0))
                    .map((q, i) => (
                      <WhatsAppQuestionPreview
                        key={q.id}
                        question={q.question}
                        options={q.options || []}
                        index={i}
                        total={questions.length}
                      />
                    ))}
                </div>
              )}
            </div>
          )}

          {step === 3 && test && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="Students reach it by" value={cell ? cellLabel(cell) : "Keyword, automation or AI"} />
                <Stat label="Questions" value={String(questions.length)} />
                <Stat label="Type" value={b.mode === "test" ? `Timed, ${b.duration} min` : "Practice"} />
              </div>
              {unanswered > 0 && (
                <Warn>{unanswered} question(s) have no correct answer and won’t score.</Warn>
              )}
              {clash && <Warn>“{clash.title}” is also live for {cellLabel(cell)}.</Warn>}
              {!cell && (
                <p className="text-xs text-muted-foreground">
                  This test isn’t in the screening. Send it with the “Dispatch Test” automation step, or let the AI offer it.
                </p>
              )}
              <div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4">
                <div>
                  <p className="text-sm font-semibold">{test.is_active ? "Live" : "Draft"}</p>
                  <p className="text-xs text-muted-foreground">
                    {test.is_active
                      ? "Students can take this test now."
                      : "Students can’t reach this test until you switch it on."}
                  </p>
                </div>
                <Switch checked={test.is_active} onCheckedChange={(v) => setActive(v)} />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t bg-muted/40 px-5 py-3">
          <Button variant="ghost" size="sm" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
            <ChevronLeft className="size-4" /> Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button size="sm" onClick={next} disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {step === 0 && !testId ? "Create and add questions" : "Next"} <ChevronRight className="size-4" />
            </Button>
          ) : (
            <Button size="sm" onClick={onClose}>
              <Check className="size-4" /> Done
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function blankBasics(preset: Cell | null, s: ScreeningConfig): Basics {
  return {
    title: "",
    titleTouched: false,
    cls: preset && preset.cls !== ANY_CLASS ? preset.cls : s.classType === "text" ? ANY_CLASS : NONE,
    subject: preset ? preset.subject : NONE,
    mode: "practice",
    duration: 30,
    passMark: 50,
    startMessage: "",
    shuffle: false,
  };
}

function ModeCard({
  active,
  icon: Icon,
  title,
  text,
  onClick,
}: {
  active: boolean;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-colors",
        active ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-accent/50",
      )}
    >
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", active ? "bg-primary text-primary-foreground" : "bg-muted")}>
        <Icon className="size-4" />
      </span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
        <GraduationCap className="size-3.5 text-primary" /> {value}
      </p>
    </div>
  );
}

function Warn({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
      <AlertTriangle className="mt-px size-3.5 shrink-0" /> {children}
    </p>
  );
}
