"use client";

import { useCallback, useEffect, useState } from "react";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushMode = "needs_human" | "all";

export type PushStatus =
  /** Checking browser support / current subscription. */
  | "loading"
  /** Server has no VAPID keys yet: hide the feature. */
  | "unconfigured"
  /** Browser can't do web push (or the service worker isn't running). */
  | "unsupported"
  /** iPhone/iPad Safari tab: push works only after Add to Home Screen. */
  | "ios_needs_install"
  /** The user blocked notifications for this site in the browser. */
  | "denied"
  | "off"
  | "on";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

async function getRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (!("serviceWorker" in navigator)) return undefined;
  // The worker registers after page load (production only), so give it a moment.
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 4000)),
  ]);
}

/**
 * State and actions for web push on this device: turn on/off, choose which
 * chats alert you, hide message text, and send a test.
 */
export function usePushNotifications() {
  const [status, setStatus] = useState<PushStatus>("loading");
  const [mode, setModeState] = useState<PushMode>("needs_human");
  const [showPreview, setShowPreviewState] = useState(true);
  const [busy, setBusy] = useState(false);
  const [endpoint, setEndpoint] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!PUBLIC_KEY) return setStatus("unconfigured");
    if (!("Notification" in window) || !("PushManager" in window) || !("serviceWorker" in navigator)) {
      return setStatus(isIOS() && !isStandalone() ? "ios_needs_install" : "unsupported");
    }
    if (Notification.permission === "denied") return setStatus("denied");
    const reg = await getRegistration();
    if (!reg) return setStatus("unsupported");
    const sub = await reg.pushManager.getSubscription();
    if (!sub) {
      setEndpoint(null);
      return setStatus("off");
    }
    setEndpoint(sub.endpoint);
    // Server may have pruned it (e.g. after a reinstall): treat as off.
    const res = await fetch(`/api/push/subscriptions?endpoint=${encodeURIComponent(sub.endpoint)}`).catch(() => null);
    const json = res?.ok ? await res.json().catch(() => null) : null;
    if (json?.subscription) {
      setModeState(json.subscription.mode);
      setShowPreviewState(json.subscription.show_preview);
      setStatus("on");
    } else {
      setStatus("off");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const enable = useCallback(async (): Promise<string | null> => {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "off");
        return "Notifications were not allowed.";
      }
      const reg = await getRegistration();
      if (!reg) return "This browser can't receive notifications right now. Try reloading the page.";
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(PUBLIC_KEY) }));
      const res = await fetch("/api/push/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON(), mode, show_preview: showPreview }),
      });
      if (!res.ok) return "Couldn't save this device. Please try again.";
      setEndpoint(sub.endpoint);
      setStatus("on");
      return null;
    } catch (err) {
      console.error("[push] enable failed:", err);
      return "Couldn't turn on notifications on this device.";
    } finally {
      setBusy(false);
    }
  }, [mode, showPreview]);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const reg = await getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscriptions", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }
      setEndpoint(null);
      setStatus("off");
    } finally {
      setBusy(false);
    }
  }, []);

  const savePrefs = useCallback(
    async (next: { mode?: PushMode; show_preview?: boolean }) => {
      if (next.mode) setModeState(next.mode);
      if (next.show_preview !== undefined) setShowPreviewState(next.show_preview);
      if (!endpoint) return;
      await fetch("/api/push/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint, ...next }),
      }).catch(() => {});
    },
    [endpoint],
  );

  const sendTest = useCallback(async (): Promise<string | null> => {
    const res = await fetch("/api/push/test", { method: "POST" }).catch(() => null);
    if (res?.ok) return null;
    const json = await res?.json().catch(() => null);
    return json?.error ?? "Couldn't send a test notification.";
  }, []);

  return {
    status,
    mode,
    showPreview,
    busy,
    enable,
    disable,
    setMode: (m: PushMode) => savePrefs({ mode: m }),
    setShowPreview: (v: boolean) => savePrefs({ show_preview: v }),
    sendTest,
  };
}
