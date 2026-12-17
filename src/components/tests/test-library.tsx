"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmationModal } from "@/components/ui/confirmation-modal";
import { cn } from "@/lib/utils";
import type { Test } from "@/types";
import {
  ANY_CLASS,
  cellOf,
  introFieldsFor,
  readScreening,
  reroute,
  rowsOf,
  type Cell,
  type ScreeningConfig,
} from "@/lib/tests/screening";
import { TestWizard } from "@/components/tests/test-wizard";
import { StudentEntryCard } from "@/components/tests/student-entry";

export function TestLibraryScreen() {
  const [tests, setTests] = useState<Test[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizard, setWizard] = useState<{ testId: string | null; preset: Cell | null } | null>(null);
  const [toDelete, setToDelete] = useState<Test | null>(null);

  const fetchTests = useCallback(async () => {
    try {
      const res = await fetch("/api/tests", { cache: "no-store" });
      if (res.ok) setTests(((await res.json()).tests ?? []) as Test[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  const screening = useMemo(() => readScreening(tests), [tests]);
  const targets = tests.filter((t) => !t.is_entry);

  const byCell = useMemo(() => {
    const map = new Map<string, Test[]>();
    for (const t of targets) {
      const c = cellOf(t, screening);
      if (!c) continue;
      const k = `${c.cls}\u0001${c.subject}`;
      map.set(k, [...(map.get(k) ?? []), t]);
    }
    return map;
  }, [targets, screening]);
  const others = targets.filter((t) => !cellOf(t, screening));

  async function deleteTest(t: Test) {
    const res = await fetch(`/api/tests/${t.id}`, { method: "DELETE" });
    if (!res.ok) toast.error("Could not delete the test");
    else toast.success("Test deleted");
    setToDelete(null);
    fetchTests();
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const rows = rowsOf(screening);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="app-title text-2xl">Tests &amp; Practice</h1>
          <p className="text-sm text-muted-foreground">
            Students message you, choose their class and subject, and go straight into the right test.
          </p>
        </div>
        <Button onClick={() => setWizard({ testId: null, preset: null })}>
          <Plus className="size-4" /> New test
        </Button>
      </div>

      <ScreeningCard tests={tests} screening={screening} onSaved={fetchTests} />

      {/* Coverage grid */}
      <section className="bento space-y-3 p-5">
        <div>
          <h2 className="app-title text-base">Tests by class and subject</h2>
          <p className="text-xs text-muted-foreground">
            Tap an empty box to create the test for it. Students are only offered classes and subjects that have a Live
            test.
          </p>
        </div>
        {(() => {
          const routed = tests.filter((t) => !t.is_entry && t.route_rules && Object.keys(t.route_rules).length > 0);
          const drafts = routed.filter((t) => !t.is_active).length;
          if (routed.length === 0 || routed.length === drafts) {
            return (
              <p className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {routed.length === 0
                  ? "No tests are set up for the screening yet, so students who ask for a test will be told none are open."
                  : "All your tests are Drafts, so students who ask for a test will be told none are open. Open a test and switch it to Live."}
              </p>
            );
          }
          return null;
        })()}
        {screening.subjects.length === 0 || rows.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Add your classes and subjects above to see the grid.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-1.5 text-sm">
              <thead>
                <tr>
                  <th className="w-24 text-left text-xs font-medium text-muted-foreground">
                    {screening.classType === "choice" ? "Class" : ""}
                  </th>
                  {screening.subjects.map((s) => (
                    <th key={s} className="min-w-36 text-left text-xs font-semibold">
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((cls) => (
                  <tr key={cls}>
                    <th className="text-left align-top text-xs font-semibold">{cls === ANY_CLASS ? "Any class" : cls}</th>
                    {screening.subjects.map((subject) => {
                      const list = byCell.get(`${cls}\u0001${subject}`) ?? [];
                      const live = list.filter((t) => t.is_active);
                      return (
                        <td key={subject} className="align-top">
                          {list.length === 0 ? (
                            <button
                              type="button"
                              onClick={() => setWizard({ testId: null, preset: { cls, subject } })}
                              className="flex h-full min-h-16 w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-dashed text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                            >
                              <Plus className="size-3.5" /> Add test
                            </button>
                          ) : (
                            <div className="space-y-1">
                              {list.map((t) => (
                                <TestChip key={t.id} test={t} onOpen={() => setWizard({ testId: t.id, preset: null })} />
                              ))}
                              {live.length > 1 && (
                                <p className="flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400">
                                  <AlertTriangle className="size-3" /> {live.length} live: keep one
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Tests outside the screening */}
      {others.length > 0 && (
        <section className="bento space-y-3 p-5">
          <div>
            <h2 className="app-title text-base">Other tests</h2>
            <p className="text-xs text-muted-foreground">
              Not reached through the screening. Send them by keyword or automation, or let the AI offer them.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((t) => (
              <div key={t.id} className="flex items-center gap-2">
                <TestChip test={t} onOpen={() => setWizard({ testId: t.id, preset: null })} className="flex-1" />
                <Button
                  variant="ghost"
                  size="sm"
                  className="size-8 p-0 text-destructive"
                  aria-label={`Delete ${t.title}`}
                  onClick={() => setToDelete(t)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <StudentEntryCard entryId={screening.entryId} hasRoutes={byCell.size > 0} />

      {wizard && (
        <TestWizard
          open
          testId={wizard.testId}
          preset={wizard.preset}
          screening={screening}
          tests={tests}
          onClose={() => {
            setWizard(null);
            fetchTests();
          }}
          onChanged={fetchTests}
        />
      )}

      <ConfirmationModal
        open={!!toDelete}
        onOpenChange={(v) => {
          if (!v) setToDelete(null);
        }}
        onConfirm={() => toDelete && deleteTest(toDelete)}
        title="Delete test?"
        description={`“${toDelete?.title ?? ""}” and all its questions will be deleted. This can’t be undone.`}
        variant="destructive"
        confirmText="Delete"
      />
    </div>
  );
}

function TestChip({ test, onOpen, className }: { test: Test; onOpen: () => void; className?: string }) {
  const count = test.question_count ?? 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "w-full cursor-pointer rounded-xl border bg-card p-2.5 text-left transition-colors hover:border-primary",
        className,
      )}
    >
      <span className="line-clamp-1 text-xs font-semibold">{test.title}</span>
      <span className="mt-1 flex flex-wrap items-center gap-1">
        <Badge variant={test.is_active ? "default" : "outline"} className="text-[10px]">
          {test.is_active ? "Live" : "Draft"}
        </Badge>
        <span className="text-[11px] text-muted-foreground">
          {count} Q · {test.mode === "test" ? `${test.duration_minutes ?? "?"} min` : "Practice"}
        </span>
        {count === 0 && <span className="text-[11px] text-amber-700 dark:text-amber-400">needs questions</span>}
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  Screening: the two questions every student answers                 */
/* ------------------------------------------------------------------ */

function ScreeningCard({
  tests,
  screening,
  onSaved,
}: {
  tests: Test[];
  screening: ScreeningConfig;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<ScreeningConfig>(screening);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) setDraft(screening);
  }, [screening, editing]);

  const empty = screening.subjects.length === 0;
  const open = editing || empty;

  async function save() {
    if (!draft.subjectLabel.trim() || (draft.classType === "choice" && !draft.classLabel.trim())) {
      return toast.error("Give both questions some wording");
    }
    if (draft.classType === "choice" && draft.classes.length === 0) return toast.error("Add at least one class");
    if (draft.subjects.length === 0) return toast.error("Add at least one subject");
    if (draft.classes.length > 10 || draft.subjects.length > 10) {
      return toast.error("WhatsApp allows up to 10 choices per question");
    }

    setSaving(true);
    try {
      const intro_fields = introFieldsFor(draft);
      const res = await fetch(screening.entryId ? `/api/tests/${screening.entryId}` : "/api/tests", {
        method: screening.entryId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          screening.entryId
            ? { intro_fields, is_entry: true, is_active: true }
            : { title: "Entry Screening", mode: "practice", is_active: true, is_entry: true, intro_fields },
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save the screening");

      // Keep every test in the right box (or take it off a removed class/subject).
      for (const change of reroute(tests, screening, draft)) {
        const r = await fetch(`/api/tests/${change.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ route_rules: change.route_rules }),
        });
        if (!r.ok) toast.error("One test’s routing couldn’t be updated. Open it and save again.");
      }
      toast.success("Screening saved");
      setEditing(false);
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the screening");
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <section className="bento flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="space-y-1.5">
          <h2 className="app-title text-base">Screening</h2>
          <p className="text-xs text-muted-foreground">
            {screening.classType === "choice" ? (
              <>
                “{screening.classLabel}” → {screening.classes.join(", ")}
                <br />
              </>
            ) : (
              <>“{screening.classLabel}” (typed, not used for routing)<br /></>
            )}
            “{screening.subjectLabel}” → {screening.subjects.join(", ")}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          <Pencil className="size-3.5" /> Edit
        </Button>
      </section>
    );
  }

  return (
    <section className="bento space-y-4 p-5">
      <div>
        <h2 className="app-title text-base">Screening</h2>
        <p className="text-xs text-muted-foreground">
          The two questions every student answers first. Each answer is a WhatsApp button (up to 10).
        </p>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">1. Class</span>
            <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <input
                type="checkbox"
                checked={draft.classType === "text"}
                onChange={(e) => setDraft((d) => ({ ...d, classType: e.target.checked ? "text" : "choice" }))}
              />
              Students type it (route by subject only)
            </label>
          </div>
          <Input
            value={draft.classLabel}
            onChange={(e) => setDraft((d) => ({ ...d, classLabel: e.target.value }))}
            placeholder="Which class are you in?"
            aria-label="Class question"
          />
          {draft.classType === "choice" && (
            <ChipList
              values={draft.classes}
              placeholder="Add a class, e.g. S6"
              onChange={(classes) => setDraft((d) => ({ ...d, classes }))}
            />
          )}
        </div>
        <div className="space-y-2">
          <span className="text-xs font-semibold">2. Subject</span>
          <Input
            value={draft.subjectLabel}
            onChange={(e) => setDraft((d) => ({ ...d, subjectLabel: e.target.value }))}
            placeholder="Which subject do you want to practise?"
            aria-label="Subject question"
          />
          <ChipList
            values={draft.subjects}
            placeholder="Add a subject, e.g. Maths"
            onChange={(subjects) => setDraft((d) => ({ ...d, subjects }))}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />} Save screening
        </Button>
        {!empty && (
          <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={saving}>
            Cancel
          </Button>
        )}
        <span className="text-[11px] text-muted-foreground">
          Removing a class or subject takes its tests out of the screening; they aren’t deleted.
        </span>
      </div>
    </section>
  );
}

function ChipList({
  values,
  placeholder,
  onChange,
}: {
  values: string[];
  placeholder: string;
  onChange: (v: string[]) => void;
}) {
  const [text, setText] = useState("");
  function add() {
    // Commas add several at once: "S1, S2, S3".
    const incoming = text.split(",").map((s) => s.trim()).filter(Boolean);
    const next = [...values];
    for (const v of incoming) if (!next.some((x) => x.toLowerCase() === v.toLowerCase())) next.push(v);
    onChange(next.slice(0, 10));
    setText("");
  }
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className="h-9"
        />
        <Button type="button" variant="outline" size="sm" onClick={add} disabled={!text.trim() || values.length >= 10}>
          <Plus className="size-3.5" /> Add
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-full border bg-muted px-2.5 py-1 text-xs">
            {v}
            <button
              type="button"
              aria-label={`Remove ${v}`}
              className="cursor-pointer text-muted-foreground hover:text-destructive"
              onClick={() => onChange(values.filter((x) => x !== v))}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        {values.length === 0 && <span className="text-xs text-muted-foreground">None yet. Separate several with commas.</span>}
      </div>
    </div>
  );
}
