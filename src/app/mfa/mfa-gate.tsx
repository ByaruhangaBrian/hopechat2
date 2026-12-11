"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, LogOut, MessageSquare, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TwoFactorSetup } from "@/components/auth/two-factor-setup";

/** Only same-site relative paths, so ?next= can't bounce users elsewhere. */
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/mfa")) return "/dashboard";
  return raw;
}

/**
 * The proxy sends users here when their account has two-factor sign-in
 * and this session hasn't passed it yet, or (with ADMIN_MFA_REQUIRED) when
 * a super admin still has to set it up.
 */
export function MfaGate() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [mode, setMode] = useState<"loading" | "challenge" | "setup">("loading");
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = () => {
    // Full navigation so the proxy sees the upgraded (aal2) session cookie.
    window.location.assign(next);
  };

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === "aal2") return finish();
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const verified = factors?.totp?.[0];
      if (verified) {
        setFactorId(verified.id);
        setMode("challenge");
      } else {
        setMode("setup");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verify = async () => {
    if (!factorId) return;
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
    setBusy(false);
    if (err) {
      setError("That code didn't match. Use the newest code from your authenticator app.");
      setCode("");
      return;
    }
    finish();
  };

  const signOut = async () => {
    await createClient().auth.signOut();
    window.location.assign("/login");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <MessageSquare className="size-4.5" />
          </span>
          <span className="text-base font-bold text-foreground">HopeChat</span>
        </div>

        {mode === "loading" && (
          <div className="flex justify-center py-10">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        )}

        {mode === "challenge" && (
          <>
            <h1 className="flex items-center gap-2 text-xl font-bold text-foreground">
              <ShieldCheck className="size-5 text-primary" /> Enter your code
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Open your authenticator app and enter the 6-digit code for HopeChat.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void verify();
              }}
              className="mt-5 space-y-3"
            >
              <Input
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="h-11 text-center font-mono text-lg tracking-[0.4em]"
                aria-label="6-digit code"
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="h-10 w-full" disabled={busy || code.length !== 6}>
                {busy && <Loader2 className="size-4 animate-spin" />}
                Verify
              </Button>
            </form>
            <p className="mt-4 text-xs text-muted-foreground">
              Lost your phone? Email info@hopechat.net from your account email and we&apos;ll help you back in.
            </p>
          </>
        )}

        {mode === "setup" && (
          <>
            <h1 className="flex items-center gap-2 text-xl font-bold text-foreground">
              <ShieldCheck className="size-5 text-primary" /> Set up two-factor sign-in
            </h1>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">
              The admin portal requires a code from your phone in addition to your password.
            </p>
            <TwoFactorSetup onDone={finish} />
          </>
        )}

        <button
          type="button"
          onClick={signOut}
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <LogOut className="size-3.5" /> Sign out
        </button>
      </div>
    </div>
  );
}
