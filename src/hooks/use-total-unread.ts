"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Conversation } from "@/types";

/**
 * Count of conversations with at least one unread inbound message for
 * the current user. Used by the sidebar to surface a green dot on the
 * Inbox nav entry when the user is elsewhere in the app.
 *
 * Each hook instance gets its own realtime channel (the sidebar and the
 * mobile tab bar both use it). Supabase returns the existing channel for a
 * repeated name, and adding listeners to an already-subscribed channel
 * throws, so the name must be unique per instance.
 */
export function useTotalUnread(): number {
  const [total, setTotal] = useState(0);

  // Keep a live local mirror of {id: unread_count} so INSERT/UPDATE/DELETE
  // events can adjust the total in O(1) without refetching.
  const countsRef = useRef<Map<string, number>>(new Map());
  const channelSuffix = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    // Initial load. RLS scopes this to the signed-in user automatically —
    // no explicit user_id filter needed here. Only unread conversations are
    // fetched: read ones contribute nothing to the total, and loading every
    // conversation hit the API row limit on busy workspaces.
    (async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("id, unread_count")
        .gt("unread_count", 0);
      if (cancelled || error || !data) return;

      const map = new Map<string, number>();
      let sum = 0;
      for (const row of data as { id: string; unread_count: number }[]) {
        const n = row.unread_count ?? 0;
        map.set(row.id, n);
        if (n > 0) sum += 1;
      }
      countsRef.current = map;
      setTotal(sum);
    })();

    const channel = supabase
      .channel(`total-unread-realtime-${channelSuffix}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        (payload) => {
          const map = countsRef.current;
          if (payload.eventType === "DELETE") {
            const oldRow = payload.old as Partial<Conversation>;
            if (oldRow.id) map.delete(oldRow.id);
          } else {
            const row = payload.new as Conversation;
            if ((row.unread_count ?? 0) > 0) map.set(row.id, row.unread_count);
            else map.delete(row.id);
          }
          // Recompute — cheap, the map only holds unread conversations.
          let sum = 0;
          for (const n of map.values()) if (n > 0) sum += 1;
          setTotal(sum);
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [channelSuffix]);

  return total;
}
