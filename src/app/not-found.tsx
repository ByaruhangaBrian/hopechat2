import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { StatusScreen } from "@/components/system/status-screen";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <StatusScreen
      fullPage
      code="404"
      title="We couldn't find that page"
      description="The link may be broken, or the page may have moved. Check the address, or head back to somewhere familiar."
      actions={
        <>
          <Link href="/" className={cn(buttonVariants(), "h-10 rounded-xl px-5 font-bold")}>
            Go to homepage
          </Link>
          <Link
            href="/dashboard"
            className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-xl px-5 font-bold")}
          >
            Open my dashboard
          </Link>
        </>
      }
    />
  );
}
