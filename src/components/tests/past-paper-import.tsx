"use client";

import React, { useEffect, useState } from "react";
import { FileUp, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { DraftQuestion } from "@/lib/tests/extract";

const MAX_BYTES = 4 * 1024 * 1024;
const MAX_IMAGE_SIDE = 2000;

/** Shrink a phone photo so it fits the upload limit and reads quickly. */
async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= MAX_BYTES) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }) : file;
}

export function PastPaperImport({
  testId,
  onExtracted,
  onCancel,
}: {
  testId: string;
  onExtracted: (drafts: DraftQuestion[]) => void;
  onCancel: () => void;
}) {
  const [info, setInfo] = useState<{ cost: number; balance: number } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    fetch(`/api/tests/${testId}/extract`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setInfo({ cost: d.cost, balance: d.balance }))
      .catch(() => {});
  }, [testId]);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const ready = await shrinkImage(f);
    if (ready.size > MAX_BYTES) {
      toast.error("That file is bigger than 4 MB. Split the paper, or upload photos of the pages one at a time.");
      e.target.value = "";
      return;
    }
    setFile(ready);
  }

  async function run() {
    if (!file) return;
    setRunning(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(`/api/tests/${testId}/extract`, { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "The AI could not read this file.");
        return;
      }
      if (!data.questions?.length) {
        toast(data.message || "No multiple-choice questions were found.");
        return;
      }
      toast.success(
        `${data.questions.length} question(s) found${data.skipped ? `, ${data.skipped} skipped` : ""}. ${data.credits_used} credits used.`,
      );
      if (typeof data.balance === "number" && info) setInfo({ ...info, balance: data.balance });
      onExtracted(data.questions as DraftQuestion[]);
    } catch {
      toast.error("Network error. No credits were used.");
    } finally {
      setRunning(false);
    }
  }

  const short = info ? info.balance < info.cost : false;

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tile-amber text-tile-amber-ink">
          <Sparkles className="size-4" />
        </span>
        <div>
          <p className="text-sm font-semibold">Upload a past paper</p>
          <p className="text-xs text-muted-foreground">
            A PDF or a clear photo of the pages (up to 4 MB). The AI copies the multiple-choice questions, works out
            the answers and adds a short explanation. You check everything before it’s saved. Essay questions and
            ones that need a diagram are skipped.
          </p>
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed p-4 hover:bg-accent/40">
        <FileUp className="size-5 text-muted-foreground" />
        <span className="text-sm">{file ? file.name : "Choose a PDF or photo"}</span>
        <input
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          onChange={pick}
          className="sr-only"
        />
      </label>

      <p className="text-xs text-muted-foreground">
        {info ? (
          <>
            Reading one paper uses <b className="text-foreground">{info.cost} credits</b>. Your balance:{" "}
            {info.balance.toLocaleString()} credits. Credits are only used if questions are found.
          </>
        ) : (
          "Checking the credit cost…"
        )}
      </p>
      {short && (
        <p className="text-xs text-destructive">Not enough credits. Top up in Settings → Plan &amp; Billing.</p>
      )}

      <div className="flex gap-2">
        <Button size="sm" onClick={run} disabled={!file || running || short}>
          {running ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
          {running ? "Reading the paper…" : info ? `Read paper (${info.cost} credits)` : "Read paper"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={running}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
