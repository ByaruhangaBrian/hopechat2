"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { SubscriptionBanner } from "@/components/billing/subscription-banner";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { PushPrompt } from "@/components/pwa/push-prompt";
import { ConsentNotice } from "@/components/consent/consent-notice";
import { IdleTimeoutManager } from "@/components/auth/idle-timeout-manager";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { BusinessCommandPalette } from "@/components/command/business-command-palette";
import { canAccess, type PermissionKey } from "@/lib/permissions";
import { cn } from "@/lib/utils";

// Paths that are business configuration — denied users get bounced to the
// dashboard. The sidebar hides the links, this keeps direct URLs honest.
const pathGates: { path: string; permission: PermissionKey }[] = [
  { path: "/ai", permission: "ai" },
  { path: "/automations", permission: "automations" },
  { path: "/broadcasts", permission: "broadcasts" },
  { path: "/bookings", permission: "bookings" },
];

// Auth-gated dashboard shell. Extracted from the layout so the layout
// itself can stay a server component and export metadata (noindex) —
// client components can't export Next's metadata object.

function DashboardShellInner({ children }: { children: React.ReactNode }) {
  const { user, profile, loading: authLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Profile loading state - wait for profile if user is present
  const loading = authLoading || (user && !profile);

  // Sidebar drawer state — only used on mobile. On lg+ the sidebar is
  // always visible and this stays at `false` (ignored by the component).
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push("/login");
      } else if (profile?.business?.name === "My Business") {
        router.push("/onboarding");
      }
    }
  }, [user, profile, loading, router]);

  // Enforce per-user menu permissions on direct URL access. Requires a
  // loaded profile so we never bounce a user whose profile just errored.
  useEffect(() => {
    if (loading || !user || !profile) return;
    const denied = pathGates.find(
      (g) => pathname === g.path || pathname.startsWith(`${g.path}/`),
    );
    if (
      denied &&
      !canAccess(profile.permissions, denied.permission, profile.role)
    ) {
      router.replace("/dashboard");
    }
  }, [loading, user, profile, pathname, router]);

  // Handle post-signup onboarding automation
  useEffect(() => {
    async function processOnboarding() {
      // Read WhatsApp config from sessionStorage (set during signup)
      let onboardingConfig: Record<string, string> | null = null;
      try {
        const stored = sessionStorage.getItem('onboarding_whatsapp');
        if (stored) {
          onboardingConfig = JSON.parse(stored);
        }
      } catch {
        return;
      }

      if (!onboardingConfig) return;

      try {
        console.log("[Onboarding] Automating WhatsApp setup...");
        const res = await fetch('/api/whatsapp/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(onboardingConfig),
        });

        if (res.ok) {
          console.log("[Onboarding] WhatsApp setup successful. Clearing sessionStorage...");
          sessionStorage.removeItem('onboarding_whatsapp');
        } else {
          const errData = await res.json();
          console.error('[Onboarding] WhatsApp setup failed:', errData.error);
        }
      } catch (err) {
        console.error('[Onboarding] WhatsApp setup exception:', err);
      }
    }

    if (!loading && user) {
      processOnboarding();
    }
  }, [user, loading]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-primary border-t-[var(--sun)]" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  // The inbox thread has its own composer pinned to the bottom, so the
  // mobile tab bar would cover it there.
  const isInbox = pathname?.startsWith("/inbox");

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <IdleTimeoutManager />
      <BusinessCommandPalette />
      <Sidebar open={sidebarOpen} onClose={closeSidebar} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header onOpenSidebar={() => setSidebarOpen(true)} />
        <SubscriptionBanner />
        <InstallPrompt />
        <PushPrompt />
        <ConsentNotice />
        {/* Compact padding across pages; full-bleed for Inbox */}
        <main
          className={cn(
            "flex-1 overflow-y-auto",
            isInbox
              ? "overflow-hidden p-0"
              : "p-3 sm:p-5 lg:p-6"
          )}
        >
          {children}
        </main>
        {!isInbox && <MobileTabBar onOpenMenu={() => setSidebarOpen(true)} />}
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <DashboardShellInner>{children}</DashboardShellInner>
    </AuthProvider>
  );
}

