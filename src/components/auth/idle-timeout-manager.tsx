'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { Clock, LogOut, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { createClient } from '@/lib/supabase/client';
import { track } from '@/lib/activity/track';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const STORAGE_LAST_ACTIVE_KEY = 'hopechat_last_active_ts';
const STORAGE_TENANT_TIMEOUT_KEY = 'hopechat_tenant_idle_timeout_minutes';
const WARNING_WINDOW_SECONDS = 60;
const THROTTLE_ACTIVITY_MS = 3000; // Throttle listener updates to every 3s to keep CPU near 0%

// Superadmin default policy: 30 minutes
const SUPERADMIN_TIMEOUT_MINUTES = 30;

interface IdleTimeoutManagerProps {
  /** If explicitly rendered inside superadmin layout */
  isSuperAdmin?: boolean;
}

/**
 * Play a subtle, non-intrusive dual-tone chime using Web Audio API
 * to alert the user even if they are in another tab or window.
 */
function playWarningChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    // Gentle ascending tone: D5 (587.33Hz) -> A5 (880Hz)
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.setValueAtTime(880, now + 0.12);

    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.4);
  } catch {
    // Autoplay restrictions or audio disabled; ignore safely
  }
}

export function IdleTimeoutManager({ isSuperAdmin: propIsSuperAdmin }: IdleTimeoutManagerProps) {
  const pathname = usePathname();
  const { user, profile, signOut } = useAuth();
  const supabase = createClient();

  // Superadmin policy strictly applies when inside /admin routes or when propIsSuperAdmin is explicitly true
  const isSuperAdmin = Boolean(propIsSuperAdmin || pathname?.startsWith('/admin'));
  const businessId = profile?.business_id;

  // Timeout setting in minutes (0 = disabled)
  const [timeoutMinutes, setTimeoutMinutes] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem(STORAGE_TENANT_TIMEOUT_KEY);
      if (cached !== null) {
        const parsed = parseInt(cached, 10);
        if (!isNaN(parsed)) return parsed;
      }
    }
    return 0; // default for regular businesses is disabled
  });

  // Effective timeout minutes (superadmin routes enforce fixed 30m)
  const effectiveTimeout = isSuperAdmin ? SUPERADMIN_TIMEOUT_MINUTES : timeoutMinutes;

  const [showWarning, setShowWarning] = useState(false);
  const [countdown, setCountdown] = useState(WARNING_WINDOW_SECONDS);

  const mountTimeRef = useRef<number>(0);
  const lastActivityRef = useRef<number>(0);
  const lastRecordedRef = useRef<number>(0);
  const chimePlayedRef = useRef<boolean>(false);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  // Sync settings for tenant from database
  useEffect(() => {
    if (isSuperAdmin || !businessId) return;

    let mounted = true;
    async function fetchBusinessTimeout() {
      try {
        const { data } = await supabase
          .from('business_settings')
          .select('value')
          .eq('business_id', businessId)
          .maybeSingle();

        if (!mounted) return;
        const minutes = Number(data?.value?.idle_timeout_minutes);
        if (Number.isFinite(minutes) && minutes >= 0) {
          setTimeoutMinutes(minutes);
          localStorage.setItem(STORAGE_TENANT_TIMEOUT_KEY, String(minutes));
        }
      } catch (err) {
        console.error('[IdleTimeoutManager] Failed to load timeout setting:', err);
      }
    }

    fetchBusinessTimeout();

    return () => {
      mounted = false;
    };
  }, [isSuperAdmin, businessId, supabase]);

  // Listen for local configuration changes (e.g. from Settings page)
  useEffect(() => {
    const onTimeoutSettingChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ minutes: number }>;
      if (customEvent.detail && typeof customEvent.detail.minutes === 'number') {
        if (!isSuperAdmin) {
          setTimeoutMinutes(customEvent.detail.minutes);
        }
      }
    };

    window.addEventListener('hopechat:idle-timeout-change', onTimeoutSettingChange);
    return () => {
      window.removeEventListener('hopechat:idle-timeout-change', onTimeoutSettingChange);
    };
  }, [isSuperAdmin]);

  // Setup BroadcastChannel for instantaneous cross-tab activity synchronization
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const channel = new BroadcastChannel('hopechat_idle_sync');
      broadcastChannelRef.current = channel;

      channel.onmessage = (event) => {
        if (event.data?.type === 'ACTIVITY') {
          const ts = Number(event.data.timestamp);
          if (ts > lastActivityRef.current) {
            lastActivityRef.current = ts;
            setShowWarning(false);
            chimePlayedRef.current = false;
          }
        } else if (event.data?.type === 'TIMEOUT_SETTING') {
          if (!isSuperAdmin && typeof event.data.minutes === 'number') {
            setTimeoutMinutes(event.data.minutes);
          }
        }
      };

      return () => {
        channel.close();
      };
    } catch {
      // BroadcastChannel might not be supported in older contexts; fallback handles it
    }
  }, [isSuperAdmin]);

  // Action: reset user activity timestamp
  const recordActivity = useCallback(() => {
    const now = Date.now();
    if (now - lastRecordedRef.current < THROTTLE_ACTIVITY_MS) return;

    lastRecordedRef.current = now;
    lastActivityRef.current = now;

    try {
      localStorage.setItem(STORAGE_LAST_ACTIVE_KEY, String(now));
    } catch {
      // LocalStorage full or blocked
    }

    if (showWarning) {
      setShowWarning(false);
      chimePlayedRef.current = false;
    }

    if (broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage({ type: 'ACTIVITY', timestamp: now });
      } catch {
        // channel closed
      }
    }
  }, [showWarning]);

  // Global activity event listeners
  useEffect(() => {
    // Initial activity timestamp check
    const now = Date.now();
    mountTimeRef.current = now;
    lastRecordedRef.current = now;

    const stored = localStorage.getItem(STORAGE_LAST_ACTIVE_KEY);
    if (stored) {
      const parsed = parseInt(stored, 10);
      const timeoutMs = (effectiveTimeout > 0 ? effectiveTimeout : 30) * 60 * 1000;
      // Stale if NaN, non-positive, older than timeoutMs, or more than 1 min in the future
      const isStale = isNaN(parsed) || parsed <= 0 || (now - parsed >= timeoutMs) || (parsed > now + 60000);
      if (!isStale) {
        lastActivityRef.current = parsed;
      } else {
        lastActivityRef.current = now;
        try {
          localStorage.setItem(STORAGE_LAST_ACTIVE_KEY, String(now));
        } catch {}
      }
    } else {
      lastActivityRef.current = now;
      try {
        localStorage.setItem(STORAGE_LAST_ACTIVE_KEY, String(now));
      } catch {}
    }

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    const handler = () => recordActivity();

    events.forEach((evt) => {
      window.addEventListener(evt, handler, { passive: true });
    });

    // Also listen for storage event for cross-tab sync in browsers where BroadcastChannel isn't active
    const storageHandler = (e: StorageEvent) => {
      if (e.key === STORAGE_LAST_ACTIVE_KEY && e.newValue) {
        const ts = parseInt(e.newValue, 10);
        if (!isNaN(ts) && ts > lastActivityRef.current) {
          lastActivityRef.current = ts;
          setShowWarning(false);
          chimePlayedRef.current = false;
        }
      }
    };
    window.addEventListener('storage', storageHandler);

    // When tab becomes visible again, check time immediately
    const visibilityHandler = () => {
      if (!document.hidden) {
        recordActivity();
      }
    };
    document.addEventListener('visibilitychange', visibilityHandler);

    return () => {
      events.forEach((evt) => {
        window.removeEventListener(evt, handler);
      });
      window.removeEventListener('storage', storageHandler);
      document.removeEventListener('visibilitychange', visibilityHandler);
    };
  }, [recordActivity, effectiveTimeout]);

  // Handle explicit stay signed in action
  const handleStaySignedIn = () => {
    recordActivity();
    setShowWarning(false);
    chimePlayedRef.current = false;
  };

  // Handle immediate manual signout from modal
  const handleSignOutNow = async () => {
    setShowWarning(false);
    try {
      localStorage.removeItem(STORAGE_LAST_ACTIVE_KEY);
    } catch {}
    await signOut('/login');
  };

  // Main countdown interval (checks every second)
  useEffect(() => {
    if (!user || effectiveTimeout <= 0) return;

    const timeoutMs = effectiveTimeout * 60 * 1000;
    const warningMs = WARNING_WINDOW_SECONDS * 1000;

    const interval = setInterval(() => {
      const now = Date.now();

      // Mount grace period: never trigger auto-logout within the first 10 seconds of mounting
      if (mountTimeRef.current > 0 && now - mountTimeRef.current < 10000) {
        return;
      }

      // Read freshest timestamp across tabs
      let latestActive = lastActivityRef.current;
      const stored = localStorage.getItem(STORAGE_LAST_ACTIVE_KEY);
      if (stored) {
        const parsed = parseInt(stored, 10);
        if (!isNaN(parsed) && parsed > latestActive) {
          latestActive = parsed;
          lastActivityRef.current = parsed;
        }
      }

      const elapsedMs = now - latestActive;
      const remainingMs = timeoutMs - elapsedMs;

      if (remainingMs <= 0) {
        // Idle timeout reached!
        clearInterval(interval);
        setShowWarning(false);

        try {
          localStorage.removeItem(STORAGE_LAST_ACTIVE_KEY);
        } catch {}

        void track({
          category: 'auth',
          action: 'logout',
          summary: `Signed out due to inactivity timeout (${effectiveTimeout}m idle)`,
        });

        void signOut('/login?reason=timeout');
        return;
      }

      if (remainingMs <= warningMs) {
        // Within warning window
        const secLeft = Math.max(1, Math.ceil(remainingMs / 1000));
        setCountdown(secLeft);
        setShowWarning(true);

        if (!chimePlayedRef.current) {
          chimePlayedRef.current = true;
          playWarningChime();
        }
      } else {
        setShowWarning((prev) => {
          if (prev) chimePlayedRef.current = false;
          return false;
        });
      }
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [user, effectiveTimeout, signOut]);

  if (!user || effectiveTimeout <= 0) return null;

  return (
    <Dialog open={showWarning} onOpenChange={(open) => !open && handleStaySignedIn()}>
      <DialogContent className="sm:max-w-md bg-card border-border shadow-2xl">
        <DialogHeader className="items-center text-center sm:text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 ring-4 ring-amber-500/20 mb-2">
            <Clock className="size-7 animate-pulse" />
          </div>
          <DialogTitle className="text-lg font-bold text-foreground">
            Session Inactivity Warning
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground max-w-xs mt-1">
            {isSuperAdmin
              ? 'To protect administrative privileges and sensitive platform data, your session will automatically sign out in:'
              : 'To protect customer WhatsApp conversations and confidential data, your session will automatically sign out in:'}
          </DialogDescription>
        </DialogHeader>

        {/* Countdown display */}
        <div className="flex flex-col items-center justify-center py-4">
          <div className="flex items-baseline gap-1 text-4xl font-black tabular-nums tracking-tight text-amber-500">
            <span>0:{countdown < 10 ? `0${countdown}` : countdown}</span>
          </div>
          <p className="text-[11px] font-medium text-muted-foreground mt-1">
            seconds remaining
          </p>

          {/* Progress bar */}
          <div className="w-full mt-4 h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-1000 ease-linear rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, (countdown / WARNING_WINDOW_SECONDS) * 100))}%` }}
            />
          </div>
        </div>

        <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between sm:space-x-2 gap-2 mt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSignOutNow}
            className="border-border text-muted-foreground hover:bg-muted hover:text-foreground text-xs"
          >
            <LogOut className="size-3.5 mr-1" />
            Sign Out Now
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleStaySignedIn}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold text-xs shadow-md shadow-primary/20"
            autoFocus
          >
            <CheckCircle2 className="size-3.5 mr-1" />
            Stay Signed In
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
