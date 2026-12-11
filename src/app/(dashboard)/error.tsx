"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusScreen } from "@/components/system/status-screen";
import { cn } from "@/lib/utils";

// Error boundary for app pages. It renders inside the dashboard shell, so
// the sidebar and header stay usable and the user can move elsewhere
// instead of being stuck on a blank screen.
export default function DashboardError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
    Sentry.captureException(error, { tags: { boundary: "dashboard" } });
  }, [error]);

  return (
    <StatusScreen
      title="This page hit a problem"
      description={
        <>
          Your data is safe. This is usually temporary, often a weak connection. Try
          again, or open another section from the menu.
          {error.digest && (
            <span className="mt-2 block text-xs text-muted-foreground/70">
              Reference: {error.digest}
            </span>
          )}
        </>
      }
      actions={
        <>
          <Button onClick={() => unstable_retry()} className="h-10 rounded-xl px-5 font-bold">
            Try again
          </Button>
          <Link
            href="/dashboard"
            className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-xl px-5 font-bold")}
          >
            Back to dashboard
          </Link>
        </>
      }
    />
  );
}
