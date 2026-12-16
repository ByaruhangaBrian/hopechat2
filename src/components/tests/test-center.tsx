"use client";

import React, { useState } from "react";
import { BarChart3, FolderTree } from "lucide-react";
import { TestLibraryScreen } from "@/components/tests/test-library";
import { ResultsDashboard } from "@/components/results/results-dashboard";
import { cn } from "@/lib/utils";

type Tab = "library" | "results";

const TABS: Array<{ value: Tab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { value: "library", label: "Tests", icon: FolderTree },
  { value: "results", label: "Results & Insights", icon: BarChart3 },
];

export function TestCenterScreen() {
  const [tab, setTab] = useState<Tab>("library");

  return (
    <div className="flex flex-col gap-6">
      {/* Simple button-based tab bar – avoids base-ui controlled-mode quirks */}
      <div className="flex w-fit flex-wrap gap-1 rounded-full border border-border bg-card p-1 shadow-sm">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors",
              tab === t.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Only mount the active component so an error in one tab can't crash the others */}
      {tab === "library" && <TestLibraryScreen />}
      {tab === "results" && <ResultsDashboard />}
    </div>
  );
}
