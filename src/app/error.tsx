"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusScreen } from "@/components/system/status-screen";
import { cn } from "@/lib/utils";

export default function RootError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
    Sentry.captureException(error, { tags: { boundary: "root" } });
  }, [error]);

  return (
    <StatusScreen
      fullPage
      title="Something went wrong"
      description={
        <>
          This page didn&apos;t load properly. It&apos;s usually temporary, often a weak
          connection. Please try again.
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
            href="/"
            className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-xl px-5 font-bold")}
          >
            Go to homepage
          </Link>
        </>
      }
    />
  );
}
