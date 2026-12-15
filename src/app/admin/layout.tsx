"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { Header } from "@/components/layout/header";
import { IdleTimeoutManager } from "@/components/auth/idle-timeout-manager";
import { AdminCommandPalette } from "@/components/command/admin-command-palette";
import { ShieldCheck } from "lucide-react";

function AdminShellInner({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  useEffect(() => {
    if (!loading && (!user || !user.app_metadata?.is_superadmin)) {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#13201b] text-white">
        <div className="flex flex-col items-center gap-4 p-8">
          <div className="flex size-12 items-center justify-center rounded-[14px] rounded-bl-[4px] bg-[var(--sun)] text-[#0f2a22]">
            <ShieldCheck className="size-6" />
          </div>
          <div className="text-center">
            <h2 className="hc-display text-3xl">Super Admin Portal</h2>
            <p className="text-sm text-white/65 mt-1">Authenticating security credentials...</p>
          </div>
          <div className="h-1 w-32 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-1/2 animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-[var(--sun)] to-transparent" />
          </div>
        </div>
      </div>
    );
  }

  if (!user || !user.app_metadata?.is_superadmin) return null;

  return (
    <div className="admin-plane relative flex h-screen overflow-hidden bg-background">
      <IdleTimeoutManager isSuperAdmin />
      <AdminCommandPalette />
      <AdminSidebar open={sidebarOpen} onClose={closeSidebar} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="relative flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <AdminShellInner>{children}</AdminShellInner>
    </AuthProvider>
  );
}
