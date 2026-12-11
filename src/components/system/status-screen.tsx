import Link from "next/link";
import type { ReactNode } from "react";
import { MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

export const SUPPORT_EMAIL = "info@hopechat.net";

interface StatusScreenProps {
  code?: string;
  title: string;
  description: ReactNode;
  actions: ReactNode;
  /** Full-viewport layout with the brand mark (public pages). */
  fullPage?: boolean;
  className?: string;
}

/**
 * Branded layout shared by the 404 and error screens, so failures look like
 * HopeChat rather than a blank page or the framework default.
 */
export function StatusScreen({
  code,
  title,
  description,
  actions,
  fullPage = false,
  className,
}: StatusScreenProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-16 text-center",
        fullPage ? "min-h-screen bg-background" : "h-full min-h-[60vh]",
        className,
      )}
    >
      {fullPage && (
        <Link href="/" className="mb-10 flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/25">
            <MessageSquare className="size-4.5" />
          </span>
          <span className="text-lg font-extrabold tracking-tight text-foreground">HopeChat</span>
        </Link>
      )}
      {code && (
        <p className="text-sm font-extrabold uppercase tracking-widest text-primary">{code}</p>
      )}
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
        {title}
      </h1>
      <div className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">{description}</div>
      <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">{actions}</div>
      <p className="mt-10 text-xs text-muted-foreground">
        Need help? Email{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary hover:underline">
          {SUPPORT_EMAIL}
        </a>
      </p>
    </div>
  );
}
