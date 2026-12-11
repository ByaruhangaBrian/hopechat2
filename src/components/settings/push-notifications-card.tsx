"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BellRing, BellOff, Loader2, Send, Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { usePushNotifications, type PushMode } from "@/hooks/use-push-notifications";
import { cn } from "@/lib/utils";

const MODE_OPTIONS: { value: PushMode; title: string; description: string }[] = [
  {
    value: "needs_human",
    title: "Only chats that need me",
    description: "When the AI is off for a chat, a person has taken over, or the AI hands a customer to you.",
  },
  {
    value: "all",
    title: "Every new message",
    description: "Alert me for every incoming WhatsApp message, even ones the AI answers.",
  },
];

/** Settings → Profile: phone/desktop alerts for this device. */
export function PushNotificationsCard() {
  const push = usePushNotifications();
  const [testing, setTesting] = useState(false);

  if (push.status === "unconfigured") return null;

  const toggle = async (on: boolean) => {
    if (on) {
      const err = await push.enable();
      if (err) toast.error(err);
      else toast.success("Notifications are on for this device");
    } else {
      await push.disable();
      toast.success("Notifications are off for this device");
    }
  };

  const test = async () => {
    setTesting(true);
    const err = await push.sendTest();
    setTesting(false);
    if (err) toast.error(err);
    else toast.success("Test sent. It should appear in a few seconds.");
  };

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
              <BellRing className="size-4.5" />
            </span>
            <div>
              <CardTitle className="text-base">Phone & desktop notifications</CardTitle>
              <CardDescription className="mt-1">
                Get an alert on this device when customers message you, even when HopeChat is closed. Each phone or
                computer is turned on separately.
              </CardDescription>
            </div>
          </div>
          {(push.status === "on" || push.status === "off") && (
            <Switch
              checked={push.status === "on"}
              onCheckedChange={(v) => void toggle(v)}
              disabled={push.busy}
              aria-label="Notifications on this device"
            />
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {push.status === "loading" && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Checking this device…
          </p>
        )}

        {push.status === "ios_needs_install" && (
          <Notice icon={Share}>
            On iPhone and iPad, notifications work once HopeChat is on your home screen: tap{" "}
            <strong>Share</strong>, then <strong>Add to Home Screen</strong>, open HopeChat from there and come back
            to this page.
          </Notice>
        )}

        {push.status === "unsupported" && (
          <Notice icon={Smartphone}>
            This browser can&apos;t receive notifications. Use Chrome, Edge or Firefox, or install HopeChat on your
            phone.
          </Notice>
        )}

        {push.status === "denied" && (
          <Notice icon={BellOff}>
            Notifications are blocked for HopeChat in this browser. Click the lock icon next to the address bar,
            allow <strong>Notifications</strong>, then reload this page.
          </Notice>
        )}

        {push.status === "on" && (
          <>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium text-foreground">Alert me about</legend>
              {MODE_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
                    push.mode === opt.value ? "border-primary/40 bg-primary/5" : "border-border hover:bg-muted/40",
                  )}
                >
                  <input
                    type="radio"
                    name="push-mode"
                    value={opt.value}
                    checked={push.mode === opt.value}
                    onChange={() => void push.setMode(opt.value)}
                    className="mt-0.5 accent-[var(--primary)]"
                  />
                  <span>
                    <span className="block text-sm font-medium text-foreground">{opt.title}</span>
                    <span className="block text-xs text-muted-foreground">{opt.description}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium text-foreground">Show message text</p>
                <p className="text-xs text-muted-foreground">
                  Turn off to show only &ldquo;New message&rdquo; on your lock screen.
                </p>
              </div>
              <Switch
                checked={push.showPreview}
                onCheckedChange={(v) => void push.setShowPreview(v)}
                aria-label="Show message text in notifications"
              />
            </div>

            <Button variant="outline" size="sm" onClick={test} disabled={testing}>
              {testing ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              Send test notification
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Notice({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
      <Icon className="mt-0.5 size-4 shrink-0" />
      <p>{children}</p>
    </div>
  );
}
