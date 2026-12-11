"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BellRing, Loader2, X } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { canAccess } from "@/lib/permissions";
import { usePushNotifications } from "@/hooks/use-push-notifications";

const DISMISSED_KEY = "hopechat_push_prompt_dismissed_at";
const DAYS_BETWEEN_OFFERS = 30;

/**
 * Slim banner offering chat alerts on this device. Shown only to inbox
 * users who haven't decided yet (browser permission still "default"),
 * and at most once a month after being dismissed.
 */
export function PushPrompt() {
  const { profile } = useAuth();
  const push = usePushNotifications();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const at = Number(localStorage.getItem(DISMISSED_KEY) || 0);
    setDismissed(Date.now() - at < DAYS_BETWEEN_OFFERS * 86400000);
  }, []);

  const undecided = typeof Notification !== "undefined" && Notification.permission === "default";
  if (
    dismissed ||
    push.status !== "off" ||
    !undecided ||
    !canAccess(profile?.permissions, "inbox", profile?.role)
  ) {
    return null;
  }

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setDismissed(true);
  };

  const enable = async () => {
    const err = await push.enable();
    if (err) {
      toast.error(err);
      dismiss();
    } else {
      toast.success("You'll get an alert when a customer needs you");
    }
  };

  return (
    <div className="flex items-center gap-3 border-b border-primary/20 bg-primary/5 px-3.5 py-2 text-xs lg:px-5">
      <BellRing className="size-4 shrink-0 text-primary" />
      <p className="flex-1 text-foreground">
        <span className="font-semibold">Never miss a customer.</span>{" "}
        <span className="text-muted-foreground">Get an alert on this device when a chat needs you.</span>
      </p>
      <button
        type="button"
        onClick={enable}
        disabled={push.busy}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
      >
        {push.busy && <Loader2 className="size-3 animate-spin" />}
        Turn on
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Not now"
        className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
