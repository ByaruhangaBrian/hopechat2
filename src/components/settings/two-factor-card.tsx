"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmationModal } from "@/components/ui/confirmation-modal";
import { TwoFactorSetup } from "@/components/auth/two-factor-setup";

/** Settings → Profile: turn two-factor sign-in (authenticator app) on or off. */
export function TwoFactorCard() {
  const [state, setState] = useState<"loading" | "off" | "setup" | "on">("loading");
  const [factorId, setFactorId] = useState<string | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const { data } = await createClient().auth.mfa.listFactors();
    const verified = data?.totp?.[0];
    setFactorId(verified?.id ?? null);
    setState(verified ? "on" : "off");
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const turnOff = async () => {
    if (!factorId) return;
    setBusy(true);
    const { error } = await createClient().auth.mfa.unenroll({ factorId });
    setBusy(false);
    setConfirmOff(false);
    if (error) {
      toast.error("Couldn't turn off two-factor sign-in. Sign out and in again, then retry.");
      return;
    }
    toast.success("Two-factor sign-in is off");
    void refresh();
  };

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
            <ShieldCheck className="size-4.5" />
          </span>
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              Two-factor sign-in
              {state === "on" && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">On</span>
              )}
            </CardTitle>
            <CardDescription className="mt-1">
              Ask for a 6-digit code from your phone after your password, so a stolen password alone can&apos;t open
              your account.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {state === "loading" && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
        {state === "off" && (
          <Button onClick={() => setState("setup")}>
            <ShieldCheck className="size-4" /> Turn on
          </Button>
        )}
        {state === "setup" && (
          <TwoFactorSetup
            onDone={() => {
              toast.success("Two-factor sign-in is on");
              void refresh();
            }}
          />
        )}
        {state === "on" && (
          <Button variant="outline" onClick={() => setConfirmOff(true)}>
            <ShieldOff className="size-4" /> Turn off
          </Button>
        )}
      </CardContent>
      <ConfirmationModal
        open={confirmOff}
        onOpenChange={setConfirmOff}
        title="Turn off two-factor sign-in?"
        description="Your account will only be protected by your password again."
        confirmText="Turn off"
        variant="destructive"
        loading={busy}
        onConfirm={turnOff}
      />
    </Card>
  );
}
