"use client";

import { AlertTriangle, List } from "lucide-react";
import { formatQuestionForWhatsApp, type FormatOption } from "@/lib/tests/whatsapp-format";
import { cn } from "@/lib/utils";

/** One question exactly as a student sees it on WhatsApp. */
export function WhatsAppQuestionPreview({
  question,
  options,
  index,
  total,
  className,
}: {
  question: string;
  options: FormatOption[];
  index?: number;
  total?: number;
  className?: string;
}) {
  const f = formatQuestionForWhatsApp(question, options);
  return (
    <div className={cn("space-y-2", className)}>
      <div className="rounded-[1.25rem] bg-[#e9e3d3] p-3 dark:bg-[#1b2622]">
        {typeof index === "number" && (
          <p className="mb-1.5 text-center text-[10px] font-medium text-muted-foreground">
            Question {index + 1}
            {total ? ` of ${total}` : ""}
          </p>
        )}
        <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-[13px] leading-snug text-[#14261f] shadow-sm dark:bg-[#233631] dark:text-[#e6efe9]">
          <p className="whitespace-pre-wrap">{f.body || "Your question appears here"}</p>
        </div>
        {f.kind === "buttons" ? (
          <div className="mt-1 max-w-[92%] space-y-1">
            {f.items.map((it) => (
              <div
                key={it.key}
                className="rounded-xl bg-white py-1.5 text-center text-[13px] font-medium text-[#00806a] shadow-sm dark:bg-[#233631] dark:text-[#5fd3b8]"
              >
                {it.label}
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-1 max-w-[92%] rounded-xl bg-white py-1.5 text-center text-[13px] font-medium text-[#00806a] shadow-sm dark:bg-[#233631] dark:text-[#5fd3b8]">
            <span className="inline-flex items-center gap-1.5">
              <List className="size-3.5" /> Choose an answer
            </span>
            <div className="mt-1.5 border-t border-black/5 px-3 pt-1.5 text-left text-[12px] font-normal text-[#14261f] dark:border-white/10 dark:text-[#e6efe9]">
              {f.items.map((it) => (
                <div key={it.key} className="py-0.5">
                  {it.label}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {f.lettered && (
        <p className="text-[11px] text-muted-foreground">
          Some answers are too long for WhatsApp buttons, so they’re listed in the message and the buttons show letters.
        </p>
      )}
      {f.warnings.map((w) => (
        <p key={w} className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
          <AlertTriangle className="mt-px size-3.5 shrink-0" /> {w}
        </p>
      ))}
    </div>
  );
}
