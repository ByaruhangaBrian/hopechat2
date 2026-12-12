"use client";

// "Continue with Google" that runs on our own domain.
//
// Google's account picker names the site that asked for sign-in. The old
// flow went through Supabase's /authorize endpoint, so Google said
// "continue to <project>.supabase.co". Here Google Identity Services runs
// on app.hopechat.net, returns a signed ID token to this page, and we hand
// that token to Supabase with signInWithIdToken. Supabase verifies it with
// Google and signs the user in exactly as before: same user (matched by the
// Google account id), same session cookies, same database.
//
// Falls back to the old Supabase redirect when NEXT_PUBLIC_GOOGLE_CLIENT_ID
// is not set or Google's script can't load (blocked, offline, some in-app
// browsers), so Google sign-in always keeps working.

import { useCallback, useEffect, useRef, useState } from "react";
import Script from "next/script";
import { Button } from "@/components/ui/button";
import { GoogleIcon } from "@/components/ui/google-icon";
import { createClient } from "@/lib/supabase/client";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const GSI_SRC = "https://accounts.google.com/gsi/client";
/** How long to wait for Google's script before showing the fallback button. */
const LOAD_TIMEOUT_MS = 6_000;
const MAX_WIDTH = 400;

type GsiCredentialResponse = { credential?: string };

type GsiButtonOptions = {
  type: "standard";
  theme: "outline" | "filled_blue" | "filled_black";
  size: "large";
  text: "continue_with" | "signup_with" | "signin_with";
  shape: "rectangular" | "pill";
  logo_alignment: "left" | "center";
  width: number;
};

type GoogleAccountsId = {
  initialize: (config: {
    client_id: string;
    callback: (response: GsiCredentialResponse) => void;
    nonce: string;
    ux_mode: "popup";
    use_fedcm_for_button?: boolean;
    itp_support?: boolean;
    context?: "signin" | "signup" | "use";
  }) => void;
  renderButton: (parent: HTMLElement, options: GsiButtonOptions) => void;
};

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
  }
}

/** A random nonce and its SHA-256 hex digest. Google gets the hash, Supabase the raw value. */
async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const raw = btoa(String.fromCharCode(...bytes));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { raw, hashed };
}

type Props = {
  mode: "signin" | "signup";
  /** Runs after Supabase has a session. */
  onSignedIn: () => void;
  onError: (message: string) => void;
};

export function GoogleSignIn({ mode, onSignedIn, onError }: Props) {
  const label = mode === "signup" ? "Sign up with Google" : "Continue with Google";
  const holderRef = useRef<HTMLDivElement>(null);
  const nonceRef = useRef<string>("");
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">(CLIENT_ID ? "loading" : "fallback");
  const [busy, setBusy] = useState(false);

  // Keep the latest callbacks without re-initialising Google on every render.
  const onSignedInRef = useRef(onSignedIn);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onSignedInRef.current = onSignedIn;
    onErrorRef.current = onError;
  });

  const handleCredential = useCallback(async (response: GsiCredentialResponse) => {
    if (!response.credential) {
      onErrorRef.current("Google didn't return an account. Please try again.");
      return;
    }
    setBusy(true);
    const { error } = await createClient().auth.signInWithIdToken({
      provider: "google",
      token: response.credential,
      nonce: nonceRef.current,
    });
    if (error) {
      setBusy(false);
      onErrorRef.current(error.message);
      return;
    }
    onSignedInRef.current();
  }, []);

  const setUp = useCallback(async () => {
    const gsi = window.google?.accounts?.id;
    const holder = holderRef.current;
    if (!gsi || !holder) return setStatus("fallback");
    try {
      const { raw, hashed } = await makeNonce();
      nonceRef.current = raw;
      gsi.initialize({
        client_id: CLIENT_ID,
        callback: (r) => void handleCredential(r),
        nonce: hashed,
        ux_mode: "popup",
        use_fedcm_for_button: true,
        itp_support: true,
        context: mode === "signup" ? "signup" : "signin",
      });
      holder.replaceChildren();
      gsi.renderButton(holder, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: mode === "signup" ? "signup_with" : "continue_with",
        shape: "rectangular",
        logo_alignment: "center",
        width: Math.min(MAX_WIDTH, Math.max(200, Math.floor(holder.clientWidth))),
      });
      setStatus("ready");
    } catch {
      setStatus("fallback");
    }
  }, [handleCredential, mode]);

  // Give up on Google's script after a while and show the fallback button.
  useEffect(() => {
    if (status !== "loading") return;
    const t = setTimeout(() => setStatus((s) => (s === "loading" ? "fallback" : s)), LOAD_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [status]);

  // Old flow: redirect through Supabase. Still used when GIS is unavailable.
  const redirectSignIn = async () => {
    setBusy(true);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setBusy(false);
      onError(error.message);
    }
  };

  return (
    <>
      {CLIENT_ID && (
        <Script src={GSI_SRC} strategy="afterInteractive" onReady={() => void setUp()} onError={() => setStatus("fallback")} />
      )}

      {status !== "fallback" && (
        <div className="relative flex h-11 w-full items-center justify-center" aria-busy={status === "loading" || busy}>
          <div
            ref={holderRef}
            className={`flex w-full max-w-[400px] justify-center ${busy ? "pointer-events-none opacity-50" : ""}`}
          />
          {status === "loading" && (
            <div className="absolute inset-0 animate-pulse rounded-md border border-border bg-muted/40" aria-hidden />
          )}
        </div>
      )}

      {status === "fallback" && (
        <Button
          variant="outline"
          type="button"
          className="h-11 border-border bg-card hover:bg-muted/50 transition-colors"
          onClick={() => void redirectSignIn()}
          disabled={busy}
        >
          <GoogleIcon className="mr-2 h-4 w-4" />
          {label}
        </Button>
      )}
    </>
  );
}
