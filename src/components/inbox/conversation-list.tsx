"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Conversation, ConversationStatus } from "@/types";
import { Search, ChevronDown } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getAvatarGradient } from "@/lib/avatar-colors";

interface ConversationListProps {
  activeConversationId: string | null;
  onSelect: (conversation: Conversation) => void;
  conversations: Conversation[];
  onConversationsLoaded: (conversations: Conversation[]) => void;
}

const STATUS_COLORS: Record<ConversationStatus, string> = {
  open: "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]",
  pending: "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]",
  closed: "bg-slate-400/50",
};

const FILTER_OPTIONS: { label: string; value: ConversationFilter }[] = [
  { label: "All", value: "all" },
  { label: "Needs attention", value: "needs_attention" },
  { label: "Open", value: "open" },
  { label: "Pending", value: "pending" },
  { label: "Closed", value: "closed" },
];

type ConversationFilter = ConversationStatus | "all" | "needs_attention";

const CONVERSATION_PAGE_SIZE = 40;

/**
 * Strip characters that have meaning in PostgREST filter syntax (commas,
 * parentheses, wildcards, quotes, backslashes) so user input can be
 * embedded in an `.or()` expression safely.
 */
function sanitizeSearchTerm(raw: string): string {
  return raw.replace(/[,()*%\\"':]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Fetch one page of conversations (newest activity first) for a filter
 * and optional search term. `before` is the last_message_at cursor of the
 * oldest conversation already shown; null fetches the first page.
 * Search matches contact name/phone or the last message preview.
 */
async function fetchConversationPage(
  filter: ConversationFilter,
  search: string,
  before: string | null,
): Promise<{ data: Conversation[]; error: { message: string; details?: string; hint?: string; code?: string } | null }> {
  const supabase = createClient();
  let query = supabase
    .from("conversations")
    .select("*, contact:contacts(*)")
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(CONVERSATION_PAGE_SIZE);

  if (filter === "needs_attention") query = query.eq("escalated", true);
  else if (filter !== "all") query = query.eq("status", filter);
  if (before) query = query.lt("last_message_at", before);

  const term = sanitizeSearchTerm(search);
  if (term) {
    const { data: contacts, error: contactError } = await supabase
      .from("contacts")
      .select("id")
      .or(`name.ilike.*${term}*,phone.ilike.*${term}*`)
      .limit(200);
    if (contactError) return { data: [], error: contactError };

    const ids = (contacts ?? []).map((c: { id: string }) => c.id);
    const clauses = [`last_message_text.ilike.*${term}*`];
    if (ids.length) clauses.push(`contact_id.in.(${ids.join(",")})`);
    query = query.or(clauses.join(","));
  }

  const { data, error } = await query;
  return { data: (data as Conversation[]) ?? [], error };
}

export function ConversationList({
  activeConversationId,
  onSelect,
  conversations,
  onConversationsLoaded,
}: ConversationListProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ConversationFilter>("all");
  const [loading, setLoading] = useState(true);

  // Keep the latest callback in a ref so the fetch effect below can
  // have a stable, empty-dep identity. Previously the fetch useCallback
  // depended on `onConversationsLoaded`, which depends on the parent's
  // `deepLinkConvId` — so every URL change (including one the parent
  // triggered via router.replace after a click) caused a fresh
  // conversations fetch. That extra refetch was the trigger for the
  // deep-link auto-select running a second time and wiping the active
  // thread's messages.
  // Mutation lives in an effect (not render) per React 19's refs rule;
  // the fetch runs once on mount so it's fine to read the slightly
  // older value — the very next render updates the ref for any
  // subsequent async completion.
  const onConversationsLoadedRef = useRef(onConversationsLoaded);
  useEffect(() => {
    onConversationsLoadedRef.current = onConversationsLoaded;
  });

  // Latest list from the parent, read by loadMore() when appending a page.
  const conversationsRef = useRef(conversations);
  useEffect(() => {
    conversationsRef.current = conversations;
  });

  // Search is debounced and run on the server, so it finds conversations
  // that aren't in the pages loaded so far.
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // Incremented on every new (filter, search) query so a slow response for
  // an old query can't overwrite the results of a newer one.
  const queryIdRef = useRef(0);
  // last_message_at of the oldest row in the last page fetched. Tracked
  // separately from the displayed list, which can also hold conversations
  // added by realtime events or a deep link.
  const cursorRef = useRef<string | null>(null);

  // First page for the current filter + search. Loading every conversation
  // at once silently stopped at the API row limit (older chats vanished and
  // couldn't be searched) and was slow on mobile connections.
  useEffect(() => {
    const queryId = ++queryIdRef.current;

    (async () => {
      setLoading(true);
      const { data, error } = await fetchConversationPage(filter, debouncedSearch, null);
      if (queryId !== queryIdRef.current) return;

      if (error) {
        // Supabase errors have non-enumerable properties — log fields explicitly
        console.error("Failed to fetch conversations:", {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        });
        setLoading(false);
        return;
      }

      cursorRef.current = data.at(-1)?.last_message_at ?? null;
      setHasMore(data.length === CONVERSATION_PAGE_SIZE);
      onConversationsLoadedRef.current(data);
      setLoading(false);
    })();
  }, [filter, debouncedSearch]);

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return;
    const cursor = cursorRef.current;
    if (!cursor) {
      setHasMore(false);
      return;
    }

    const queryId = queryIdRef.current;
    setLoadingMore(true);
    const { data, error } = await fetchConversationPage(filter, debouncedSearch, cursor);
    setLoadingMore(false);
    if (queryId !== queryIdRef.current) return;

    if (error) {
      console.error("Failed to fetch more conversations:", error.message);
      return;
    }

    cursorRef.current = data.at(-1)?.last_message_at ?? cursor;
    setHasMore(data.length === CONVERSATION_PAGE_SIZE);
    const latest = conversationsRef.current;
    const seen = new Set(latest.map((c) => c.id));
    onConversationsLoadedRef.current([...latest, ...data.filter((c) => !seen.has(c.id))]);
  }, [loading, loadingMore, hasMore, filter, debouncedSearch]);

  // Infinite scroll: load the next page when the sentinel at the bottom of
  // the list scrolls into view.
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMore();
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  const filtered = useMemo(() => {
    // Newest activity first, including conversations bumped by realtime
    // updates after the initial load.
    let result = [...conversations].sort((a, b) =>
      (b.last_message_at ?? "").localeCompare(a.last_message_at ?? ""),
    );

    if (filter === "needs_attention") {
      result = result.filter((c) => c.escalated);
    } else if (filter !== "all") {
      result = result.filter((c) => c.status === filter);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((c) => {
        const name = c.contact?.name?.toLowerCase() ?? "";
        const phone = c.contact?.phone?.toLowerCase() ?? "";
        const lastMsg = c.last_message_text?.toLowerCase() ?? "";
        return name.includes(q) || phone.includes(q) || lastMsg.includes(q);
      });
    }

    return result;
  }, [conversations, filter, search]);

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearch(e.target.value);
    },
    []
  );

  const handleSelect = useCallback(
    (conv: Conversation) => {
      onSelect(conv);
    },
    [onSelect]
  );

  const activeFilter = FILTER_OPTIONS.find((o) => o.value === filter);

  return (
    // w-full on mobile so the list occupies the whole viewport when it's
    // the single pane showing; fixed 320px on desktop where it shares the
    // row with the thread + contact sidebar.
    <div className="flex h-full w-full flex-col border-r border-border bg-card lg:w-80">
      {/* Search + Filter */}
      <div className="space-y-2 border-b border-border p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={handleSearchChange}
            placeholder="Search conversations..."
            className="border-border bg-muted pl-9 text-sm text-foreground placeholder:text-muted-foreground/50 focus:ring-1 focus:ring-primary/50"
          />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger className="inline-flex items-center justify-center h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground rounded-md hover:bg-muted">
            {activeFilter?.label ?? "All"}
            <ChevronDown className="h-3 w-3" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="border-border bg-popover"
          >
            {FILTER_OPTIONS.map((opt) => (
              <DropdownMenuItem
                key={opt.value}
                onClick={() => setFilter(opt.value)}
                className={cn(
                  "text-sm",
                  filter === opt.value
                    ? "text-primary"
                    : "text-foreground"
                )}
              >
                {opt.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Conversation Items */}
      <ScrollArea className="flex-1">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm text-muted-foreground">No conversations found</p>
          </div>
        ) : (
          <div className="flex flex-col">
            {filtered.map((conv) => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={conv.id === activeConversationId}
                onSelect={handleSelect}
              />
            ))}
          </div>
        )}
        {!loading && hasMore && (
          <div ref={sentinelRef} className="flex justify-center py-3">
            <button
              type="button"
              onClick={() => void loadMore()}
              disabled={loadingMore}
              className="rounded-full px-3 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-60"
            >
              {loadingMore ? "Loading…" : "Load more conversations"}
            </button>
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
  onSelect: (conversation: Conversation) => void;
}

function ConversationItem({
  conversation,
  isActive,
  onSelect,
}: ConversationItemProps) {
  const contact = conversation.contact;
  const displayName = contact?.name || contact?.phone || "Unknown";
  const initials = displayName.charAt(0).toUpperCase();

  const handleClick = useCallback(() => {
    onSelect(conversation);
  }, [onSelect, conversation]);

  const timeAgo = conversation.last_message_at
    ? formatDistanceToNow(new Date(conversation.last_message_at), {
      addSuffix: false,
    })
    : "";

  return (
    <button
      onClick={handleClick}
      className={cn(
        "flex w-full items-start gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/50",
        isActive && "border-l-2 border-primary bg-muted/70"
      )}
    >
      {/* Avatar */}
      <div className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold select-none transition-transform duration-200 group-hover:scale-105",
        contact?.avatar_url ? "bg-muted" : getAvatarGradient(displayName)
      )}>
        {contact?.avatar_url ? (
          <img
            src={contact.avatar_url}
            alt={displayName}
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          initials
        )}
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold text-foreground">
            {displayName}
          </span>
          <span className="shrink-0 text-[10px] font-medium text-muted-foreground">{timeAgo}</span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          {conversation.escalated && (
            <span className="shrink-0 rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
              Escalated
            </span>
          )}
          {conversation.ai_enabled && (
            <span className="rounded-full bg-fuchsia-500/15 border border-fuchsia-500/30 px-2 py-0.5 text-[10px] font-bold text-fuchsia-600 dark:text-fuchsia-400">
              AI
            </span>
          )}
          <p className="truncate text-xs text-muted-foreground/80">
            {conversation.last_message_text || "No messages yet"}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            {conversation.unread_count > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-white shadow-sm shadow-emerald-500/30">
                {conversation.unread_count}
              </span>
            )}
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                STATUS_COLORS[conversation.status]
              )}
              title={conversation.status}
            />
          </div>
        </div>
      </div>
    </button>
  );
}

