"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentType } from "react";
import { CornerDownLeft, Loader2, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const OPEN_COMMAND_PALETTE_EVENT = "hopechat:open-command-palette";

/** Open whichever command palette is mounted (header search button, etc.). */
export function openCommandPalette() {
  window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
}

export interface CommandItem {
  id: string;
  label: string;
  group: string;
  icon?: ComponentType<{ className?: string }>;
  /** Secondary text shown after the label (phone number, path, …). */
  hint?: string;
  /** Extra words that should match this item. */
  keywords?: string;
  perform: () => void;
}

export interface CommandSearchProvider {
  group: string;
  /** Minimum query length before this provider runs. */
  minLength?: number;
  search: (query: string) => Promise<CommandItem[]>;
}

interface CommandPaletteProps {
  items: CommandItem[];
  providers?: CommandSearchProvider[];
  placeholder?: string;
}

function matches(item: CommandItem, q: string) {
  const hay = `${item.label} ${item.group} ${item.hint ?? ""} ${item.keywords ?? ""}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

/**
 * Keyboard-first command palette. Opens with Ctrl/⌘+K (or
 * openCommandPalette()), filters static commands instantly and merges in
 * debounced results from async search providers (contacts, chats, …).
 */
export function CommandPalette({ items, providers = [], placeholder = "Search pages, contacts, chats…" }: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [remote, setRemote] = useState<CommandItem[]>([]);
  const [searching, setSearching] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const searchIdRef = useRef(0);

  // Global shortcut + programmatic open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpen);
    };
  }, []);

  const handleOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery("");
      setRemote([]);
      setActive(0);
    }
  }, []);

  // Debounced async search.
  useEffect(() => {
    const q = query.trim();
    const runnable = providers.filter((p) => q.length >= (p.minLength ?? 2));
    const id = ++searchIdRef.current;
    if (!open || !runnable.length) {
      setRemote([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      const results = await Promise.all(
        runnable.map((p) => p.search(q).catch(() => [] as CommandItem[])),
      );
      if (id !== searchIdRef.current) return;
      setRemote(results.flat());
      setSearching(false);
    }, 220);
    return () => clearTimeout(t);
  }, [query, open, providers]);

  const visible = useMemo(() => {
    const q = query.trim();
    const local = q ? items.filter((i) => matches(i, q)) : items;
    return [...local, ...remote];
  }, [items, remote, query]);

  // Group while keeping a flat index for keyboard navigation.
  const groups = useMemo(() => {
    const map = new Map<string, { item: CommandItem; index: number }[]>();
    visible.forEach((item, index) => {
      const list = map.get(item.group) ?? [];
      list.push({ item, index });
      map.set(item.group, list);
    });
    return [...map.entries()];
  }, [visible]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = useCallback(
    (item: CommandItem | undefined) => {
      if (!item) return;
      handleOpenChange(false);
      // Let the dialog close before navigating/acting.
      setTimeout(() => item.perform(), 0);
    },
    [handleOpenChange],
  );

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, Math.max(visible.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(visible[active]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-[12vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        <DialogTitle className="sr-only">Command menu</DialogTitle>
        <DialogDescription className="sr-only">
          Type to search pages, actions and records. Use the arrow keys to move and Enter to open.
        </DialogDescription>

        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder={placeholder}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-list"
            aria-activedescendant={visible[active] ? `command-item-${active}` : undefined}
            className="h-12 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          {searching && <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />}
          <kbd className="hidden shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground sm:inline">
            Esc
          </kbd>
        </div>

        <div
          ref={listRef}
          id="command-palette-list"
          role="listbox"
          className="max-h-[min(60vh,420px)] overflow-y-auto p-2"
        >
          {visible.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-muted-foreground">
              {searching ? "Searching…" : "No results. Try a different word."}
            </p>
          ) : (
            groups.map(([group, entries]) => (
              <div key={group} className="mb-1.5 last:mb-0">
                <p className="px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">
                  {group}
                </p>
                {entries.map(({ item, index }) => {
                  const Icon = item.icon;
                  const isActive = index === active;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      id={`command-item-${index}`}
                      data-index={index}
                      role="option"
                      aria-selected={isActive}
                      onMouseMove={() => setActive(index)}
                      onClick={() => run(item)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                        isActive ? "bg-primary/10 text-foreground" : "text-foreground/85",
                      )}
                    >
                      {Icon && (
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-md border",
                            isActive
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-border bg-muted/60 text-muted-foreground",
                          )}
                        >
                          <Icon className="size-3.5" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                      {item.hint && (
                        <span className="max-w-[40%] shrink-0 truncate text-xs text-muted-foreground">{item.hint}</span>
                      )}
                      {isActive && <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border border-border bg-background px-1 font-semibold">↑</kbd>
            <kbd className="rounded border border-border bg-background px-1 font-semibold">↓</kbd>
            to move
            <kbd className="ml-2 rounded border border-border bg-background px-1 font-semibold">Enter</kbd>
            to open
          </span>
          <span className="hidden sm:inline">
            <kbd className="rounded border border-border bg-background px-1 font-semibold">Ctrl</kbd> +{" "}
            <kbd className="rounded border border-border bg-background px-1 font-semibold">K</kbd> anywhere
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
