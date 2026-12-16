"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardPaste,
  Copy,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ConfirmationModal } from "@/components/ui/confirmation-modal";
import { cn } from "@/lib/utils";
import type { TestQuestion } from "@/types";
import type { DraftQuestion } from "@/lib/tests/extract";
import { parsePastedQuestions } from "@/lib/tests/paste-parser";
import { generateCsvTemplate, parseImportCsv } from "@/lib/csv";
import { WA_MAX_OPTIONS } from "@/lib/tests/whatsapp-format";
import { PastPaperImport } from "@/components/tests/past-paper-import";

const LETTERS = "ABCDEFGHIJ";

type Source = null | "type" | "paste" | "csv" | "paper";

/* ------------------------------------------------------------------ */
/*  The questions step: list + four ways to add                        */
/* ------------------------------------------------------------------ */

export function QuestionEditor({
  testId,
  questions,
  refresh,
}: {
  testId: string;
  questions: TestQuestion[];
  refresh: () => Promise<void> | void;
}) {
  const [source, setSource] = useState<Source>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<{ items: DraftQuestion[]; origin: string } | null>(null);
  const [toDelete, setToDelete] = useState<TestQuestion | null>(null);
  const [busy, setBusy] = useState(false);

  const sorted = questions.slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const unanswered = sorted.filter((q) => !q.correct_answer).length;

  async function move(index: number, dir: -1 | 1) {
    const a = sorted[index];
    const b = sorted[index + dir];
    if (!a || !b) return;
    setBusy(true);
    try {
      // Swap positions (normalised to list order so duplicates can't stick).
      await Promise.all([
        fetch(`/api/tests/${testId}/questions/${a.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ position: index + dir }),
        }),
        fetch(`/api/tests/${testId}/questions/${b.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ position: index }),
        }),
      ]);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function duplicate(q: TestQuestion) {
    const res = await fetch(`/api/tests/${testId}/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: `${q.question} (copy)`,
        options: q.options,
        correct_answer: q.correct_answer,
        points: q.points,
        explanation: q.explanation ?? "",
      }),
    });
    if (!res.ok) return toast.error("Could not copy the question");
    await refresh();
  }

  async function remove(q: TestQuestion) {
    const res = await fetch(`/api/tests/${testId}/questions/${q.id}`, { method: "DELETE" });
    if (!res.ok) toast.error("Could not delete the question");
    setToDelete(null);
    await refresh();
  }

  async function saveDrafts(items: DraftQuestion[]) {
    const res = await fetch(`/api/tests/${testId}/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questions: items.map((d) => ({
          question: d.question,
          options: d.options,
          correct_answer: d.correct_answer,
          explanation: d.explanation,
          points: 1,
        })),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Could not add the questions");
      return false;
    }
    toast.success(`${data.count ?? items.length} question(s) added`);
    setDrafts(null);
    setSource(null);
    await refresh();
    return true;
  }

  return (
    <div className="space-y-4">
      {/* Ways to add */}
      {!drafts && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <AddCard
            active={source === "type"}
            icon={Pencil}
            title="Type a question"
            note="One at a time, free"
            onClick={() => setSource(source === "type" ? null : "type")}
          />
          <AddCard
            active={source === "paste"}
            icon={ClipboardPaste}
            title="Paste many"
            note="From Word or WhatsApp, free"
            onClick={() => setSource(source === "paste" ? null : "paste")}
          />
          <AddCard
            active={source === "paper"}
            icon={Sparkles}
            title="Upload past paper"
            note="AI reads it, uses credits"
            onClick={() => setSource(source === "paper" ? null : "paper")}
          />
          <AddCard
            active={source === "csv"}
            icon={FileSpreadsheet}
            title="Import CSV"
            note="From a spreadsheet, free"
            onClick={() => setSource(source === "csv" ? null : "csv")}
          />
        </div>
      )}

      {!drafts && source === "type" && (
        <QuestionForm
          testId={testId}
          onSaved={async (again) => {
            await refresh();
            if (!again) setSource(null);
          }}
          onCancel={() => setSource(null)}
        />
      )}
      {!drafts && source === "paste" && (
        <PasteBox onParsed={(items) => setDrafts({ items, origin: "pasted text" })} onCancel={() => setSource(null)} />
      )}
      {!drafts && source === "csv" && (
        <CsvBox onParsed={(items) => setDrafts({ items, origin: "CSV file" })} onCancel={() => setSource(null)} />
      )}
      {!drafts && source === "paper" && (
        <PastPaperImport testId={testId} onExtracted={(items) => setDrafts({ items, origin: "past paper" })} onCancel={() => setSource(null)} />
      )}

      {drafts && (
        <DraftReview
          origin={drafts.origin}
          drafts={drafts.items}
          onChange={(items) => setDrafts({ ...drafts, items })}
          onCancel={() => setDrafts(null)}
          onSave={saveDrafts}
        />
      )}

      {/* Current questions */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">
            {sorted.length} question{sorted.length === 1 ? "" : "s"}
          </p>
          {unanswered > 0 && (
            <p className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
              <AlertTriangle className="size-3.5" /> {unanswered} without a correct answer (they won’t score)
            </p>
          )}
        </div>
        {sorted.length === 0 && !source && !drafts && (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No questions yet. Pick one of the ways above to add some.
          </p>
        )}
        {sorted.map((q, i) =>
          editingId === q.id ? (
            <QuestionForm
              key={q.id}
              testId={testId}
              question={q}
              onSaved={async () => {
                setEditingId(null);
                await refresh();
              }}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <div key={q.id} className="flex items-start gap-3 rounded-xl border bg-card p-3">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{q.question}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {(q.options || []).map((o) => (
                    <span
                      key={o.key}
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-xs",
                        o.key === q.correct_answer
                          ? "border-primary bg-primary/10 font-medium text-primary"
                          : "text-muted-foreground",
                      )}
                    >
                      {o.key === q.correct_answer && <Check className="mr-0.5 inline size-3" />}
                      {o.key}) {o.label}
                    </span>
                  ))}
                </div>
                {!q.correct_answer && (
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">No correct answer marked</p>
                )}
                {q.explanation && <p className="mt-1 text-xs text-muted-foreground">Why: {q.explanation}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <IconBtn label="Move up" disabled={busy || i === 0} onClick={() => move(i, -1)} icon={ArrowUp} />
                <IconBtn label="Move down" disabled={busy || i === sorted.length - 1} onClick={() => move(i, 1)} icon={ArrowDown} />
                <IconBtn label="Edit" onClick={() => setEditingId(q.id)} icon={Pencil} />
                <IconBtn label="Duplicate" onClick={() => duplicate(q)} icon={Copy} />
                <IconBtn label="Delete" onClick={() => setToDelete(q)} icon={Trash2} danger />
              </div>
            </div>
          ),
        )}
      </div>

      <ConfirmationModal
        open={!!toDelete}
        onOpenChange={(v) => {
          if (!v) setToDelete(null);
        }}
        onConfirm={() => toDelete && remove(toDelete)}
        title="Delete question?"
        description="This question will be removed from the test. This can’t be undone."
        variant="destructive"
        confirmText="Delete"
      />
    </div>
  );
}

function AddCard({
  active,
  icon: Icon,
  title,
  note,
  onClick,
}: {
  active: boolean;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  note: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-colors",
        active ? "border-primary bg-primary/5 ring-1 ring-primary" : "bg-card hover:bg-accent/50",
      )}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <Icon className="size-4" />
      </span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{note}</span>
      </span>
    </button>
  );
}

function IconBtn({
  label,
  icon: Icon,
  onClick,
  disabled,
  danger,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn("size-8 p-0", danger && "text-destructive")}
    >
      <Icon className="size-3.5" />
    </Button>
  );
}

/* ------------------------------------------------------------------ */
/*  Type one question                                                  */
/* ------------------------------------------------------------------ */

function QuestionForm({
  testId,
  question,
  onSaved,
  onCancel,
}: {
  testId: string;
  question?: TestQuestion;
  onSaved: (addAnother: boolean) => void;
  onCancel: () => void;
}) {
  const blank = () => ({
    text: "",
    options: ["", "", "", ""],
    correct: -1,
    explanation: "",
  });
  const fromQuestion = () => ({
    text: question!.question,
    options: (question!.options || []).map((o) => o.label),
    correct: (question!.options || []).findIndex((o) => o.key === question!.correct_answer),
    explanation: question!.explanation ?? "",
  });
  const [form, setForm] = useState(question ? fromQuestion : blank);
  const [saving, setSaving] = useState(false);

  const filled = form.options.map((o) => o.trim()).filter(Boolean);

  async function submit(addAnother: boolean) {
    if (!form.text.trim()) return toast.error("Type the question");
    // Keep the answer box positions so the marked answer stays right.
    const kept = form.options
      .map((label, i) => ({ label: label.trim(), i }))
      .filter((o) => o.label);
    if (kept.length < 2) return toast.error("Add at least two answers");
    const correctPos = kept.findIndex((o) => o.i === form.correct);
    if (correctPos < 0) return toast.error("Tap the circle next to the correct answer");
    const options = kept.map((o, i) => ({ key: LETTERS[i], label: o.label }));

    setSaving(true);
    try {
      const res = await fetch(
        question ? `/api/tests/${testId}/questions/${question.id}` : `/api/tests/${testId}/questions`,
        {
          method: question ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: form.text.trim(),
            options,
            correct_answer: options[correctPos].key,
            explanation: form.explanation.trim(),
            ...(question ? {} : { points: 1 }),
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(data.error || "Could not save");
      toast.success(question ? "Question updated" : "Question added");
      if (addAnother) setForm(blank());
      onSaved(addAnother);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="space-y-3 rounded-xl border border-primary/30 bg-card p-4"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          void submit(!question);
        }
      }}
    >
      <div className="space-y-1">
        <label className="text-xs font-medium" htmlFor={`q-${question?.id ?? "new"}`}>
          Question
        </label>
        <Textarea
          id={`q-${question?.id ?? "new"}`}
          autoFocus
          value={form.text}
          onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))}
          placeholder="e.g. Which gas do plants take in during photosynthesis?"
          className="min-h-16 text-sm"
        />
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium">Answers: tap the circle next to the correct one</p>
        {form.options.map((label, i) => (
          <div key={i} className="flex items-center gap-2">
            <button
              type="button"
              aria-label={`Mark answer ${LETTERS[i]} as correct`}
              onClick={() => setForm((f) => ({ ...f, correct: i }))}
              className={cn(
                "flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                form.correct === i
                  ? "border-primary bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:border-primary",
              )}
            >
              {form.correct === i ? <Check className="size-3.5" /> : LETTERS[i]}
            </button>
            <Input
              value={label}
              onChange={(e) =>
                setForm((f) => ({ ...f, options: f.options.map((o, j) => (j === i ? e.target.value : o)) }))
              }
              placeholder={`Answer ${LETTERS[i]}`}
              className="h-9 text-sm"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Remove answer ${LETTERS[i]}`}
              disabled={form.options.length <= 2}
              onClick={() =>
                setForm((f) => ({
                  ...f,
                  options: f.options.filter((_, j) => j !== i),
                  correct: f.correct === i ? -1 : f.correct > i ? f.correct - 1 : f.correct,
                }))
              }
              className="size-8 p-0 text-muted-foreground"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        ))}
        {form.options.length < WA_MAX_OPTIONS && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 text-xs"
            onClick={() => setForm((f) => ({ ...f, options: [...f.options, ""] }))}
          >
            <Plus className="size-3" /> Add answer
          </Button>
        )}
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium" htmlFor={`e-${question?.id ?? "new"}`}>
          Explanation <span className="font-normal text-muted-foreground">(optional, shown after answering in practice)</span>
        </label>
        <Input
          id={`e-${question?.id ?? "new"}`}
          value={form.explanation}
          onChange={(e) => setForm((f) => ({ ...f, explanation: e.target.value }))}
          placeholder="e.g. Plants take in carbon dioxide and release oxygen."
          className="h-9 text-sm"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!question && (
          <Button size="sm" onClick={() => submit(true)} disabled={saving || filled.length < 2}>
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : null} Save and add next
          </Button>
        )}
        <Button size="sm" variant={question ? "default" : "outline"} onClick={() => submit(false)} disabled={saving}>
          {question ? "Save" : "Save and close"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <span className="ml-auto hidden text-[11px] text-muted-foreground sm:inline">Ctrl + Enter saves</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Paste many / CSV                                                   */
/* ------------------------------------------------------------------ */

const PASTE_EXAMPLE = `1. Which gas do plants take in?
A) Oxygen
B) Carbon dioxide
C) Nitrogen
Answer: B
Explanation: Plants use carbon dioxide to make food.`;

function PasteBox({ onParsed, onCancel }: { onParsed: (d: DraftQuestion[]) => void; onCancel: () => void }) {
  const [text, setText] = useState("");
  const [problems, setProblems] = useState<string[]>([]);

  function read() {
    const r = parsePastedQuestions(text);
    setProblems(r.problems);
    if (r.questions.length === 0) {
      toast.error("No questions found. Check the layout matches the example.");
      return;
    }
    if (r.problems.length) toast(`${r.problems.length} block(s) skipped: no answer options found`);
    onParsed(r.questions);
  }

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <div>
        <p className="text-sm font-semibold">Paste your questions</p>
        <p className="text-xs text-muted-foreground">
          Number each question, put each answer on its own line (A, B, C…), and add “Answer: B” or put * after the right
          answer. Explanations are optional.
        </p>
      </div>
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={PASTE_EXAMPLE}
        className="min-h-48 font-mono text-xs"
        autoFocus
      />
      {problems.length > 0 && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          Skipped (no answers found): {problems.slice(0, 3).join(" · ")}
          {problems.length > 3 ? " …" : ""}
        </p>
      )}
      <div className="flex gap-2">
        <Button size="sm" onClick={read} disabled={!text.trim()}>
          Read questions
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function CsvBox({ onParsed, onCancel }: { onParsed: (d: DraftQuestion[]) => void; onCancel: () => void }) {
  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportCsv(String(reader.result || ""));
      if (parsed.length === 0) return toast.error("No questions found in this CSV. Check it matches the template.");
      onParsed(
        parsed.map((q) => ({
          question: q.question,
          options: q.options,
          correct_answer: q.correct_answer,
          explanation: q.explanation,
          needs_review: !q.correct_answer,
        })),
      );
    };
    reader.readAsText(file);
  }

  function template() {
    const blob = new Blob([generateCsvTemplate()], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "test_questions_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <div>
        <p className="text-sm font-semibold">Import from a spreadsheet</p>
        <p className="text-xs text-muted-foreground">
          Columns: question, option_a, option_b, option_c, option_d, correct_option (A–D), points, and an optional
          explanation. Save from Excel or Google Sheets as CSV.
        </p>
      </div>
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={onFile}
        className="block w-full text-xs file:mr-2 file:rounded-full file:border file:border-input file:bg-background file:px-3 file:py-1 file:text-xs file:font-medium"
      />
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={template}>
          Download template
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Review drafts before saving (paste, CSV, past paper)               */
/* ------------------------------------------------------------------ */

function DraftReview({
  origin,
  drafts,
  onChange,
  onCancel,
  onSave,
}: {
  origin: string;
  drafts: DraftQuestion[];
  onChange: (d: DraftQuestion[]) => void;
  onCancel: () => void;
  onSave: (d: DraftQuestion[]) => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);
  const missing = drafts.filter((d) => !d.correct_answer).length;
  const flagged = drafts.filter((d) => d.needs_review).length;

  const update = (i: number, patch: Partial<DraftQuestion>) =>
    onChange(drafts.map((d, j) => (j === i ? { ...d, ...patch, needs_review: false } : d)));

  return (
    <div className="space-y-3 rounded-xl border border-primary/30 bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">
            Check {drafts.length} question{drafts.length === 1 ? "" : "s"} from the {origin}
          </p>
          <p className="text-xs text-muted-foreground">
            Nothing is saved yet. Tap an answer to change which one is correct, or remove questions you don’t want.
          </p>
        </div>
        {flagged > 0 && (
          <Badge variant="outline" className="border-amber-500 text-amber-700 dark:text-amber-400">
            {flagged} to check
          </Badge>
        )}
      </div>

      <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
        {drafts.map((d, i) => (
          <div
            key={i}
            className={cn(
              "rounded-xl border p-3",
              d.needs_review && "border-amber-400 bg-amber-50/60 dark:bg-amber-500/10",
            )}
          >
            <div className="flex items-start gap-2">
              <span className="mt-0.5 text-xs font-semibold text-muted-foreground">{i + 1}.</span>
              <Textarea
                value={d.question}
                onChange={(e) => update(i, { question: e.target.value })}
                className="min-h-10 flex-1 text-sm"
                aria-label={`Question ${i + 1}`}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Remove question ${i + 1}`}
                onClick={() => onChange(drafts.filter((_, j) => j !== i))}
                className="size-8 p-0 text-destructive"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 pl-5">
              {d.options.map((o) => (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => update(i, { correct_answer: o.key })}
                  className={cn(
                    "cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors",
                    o.key === d.correct_answer
                      ? "border-primary bg-primary text-primary-foreground"
                      : "hover:border-primary",
                  )}
                >
                  {o.key === d.correct_answer && <Check className="mr-0.5 inline size-3" />}
                  {o.key}) {o.label}
                </button>
              ))}
            </div>
            {d.needs_review && (
              <p className="mt-1.5 pl-5 text-xs text-amber-700 dark:text-amber-400">
                {d.correct_answer ? "The AI wasn’t sure of this answer: please check it." : "Choose the correct answer."}
              </p>
            )}
            {d.explanation && <p className="mt-1 pl-5 text-xs text-muted-foreground">Why: {d.explanation}</p>}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={saving || drafts.length === 0}
          onClick={async () => {
            setSaving(true);
            try {
              await onSave(drafts);
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
          Add {drafts.length} question{drafts.length === 1 ? "" : "s"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Discard
        </Button>
        {missing > 0 && (
          <span className="text-xs text-amber-700 dark:text-amber-400">
            {missing} without a correct answer won’t score until you mark one.
          </span>
        )}
      </div>
    </div>
  );
}
