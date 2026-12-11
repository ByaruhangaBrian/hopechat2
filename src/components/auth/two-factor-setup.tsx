"use client";

import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Enrollment {
  factorId: string;
  qr: string;
  secret: string;
}

/**
 * Enroll an authenticator app (Google Authenticator, Microsoft
 * Authenticator, Authy…) with Supabase TOTP: show the QR code, confirm one
 * code, done. Calls onDone() once the factor is verified, at which point
 * the session is already upgraded to two-factor (aal2).
 */
export function TwoFactorSetup({ onDone }: { onDone: () => void }) {
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    // Clear abandoned, never-verified attempts so a retry doesn't collide.
    const { data: factors } = await supabase.auth.mfa.listFactors();
    for (const f of factors?.all ?? []) {
      if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    const { data, error: err } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}`,
      issuer: "HopeChat",
    });
    setBusy(false);
    if (err || !data) {
      setError(err?.message || "Couldn't start two-factor setup.");
      return;
    }
    setEnrollment({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };

  const verify = async () => {
    if (!enrollment) return;
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().auth.mfa.challengeAndVerify({
      factorId: enrollment.factorId,
      code: code.trim(),
    });
    setBusy(false);
    if (err) {
      setError("That code didn't match. Check the time on your phone and try the newest code.");
      return;
    }
    onDone();
  };

  if (!enrollment) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          You&apos;ll need an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or
          Authy.
        </p>
        <Button onClick={start} disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
          Set up two-factor sign-in
        </Button>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Open your authenticator app and add a new account.</li>
        <li>Scan this QR code, or type the setup key.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-white p-4 sm:flex-row sm:items-start">
        {/* Supabase returns the QR code as an SVG data URL. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={enrollment.qr} alt="QR code for your authenticator app" className="size-40 shrink-0" />
        <div className="min-w-0 text-center sm:text-left">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#5b7069]">Setup key</p>
          <p className="mt-1 break-all font-mono text-sm text-[#12322b]">{enrollment.secret}</p>
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void verify();
        }}
        className="flex gap-2"
      >
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          placeholder="123456"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="max-w-40 font-mono tracking-widest"
          aria-label="6-digit code"
        />
        <Button type="submit" disabled={busy || code.length !== 6}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          Confirm
        </Button>
      </form>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
