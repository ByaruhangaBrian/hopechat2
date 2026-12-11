"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Loader2, MessageSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface Tx {
  id: string;
  business_id: string;
  amount_ugx: number;
  credits_added: number;
  payment_method: "mobile_money" | "card" | "manual_admin";
  payment_reference: string | null;
  status: string;
  timestamp: string;
  purpose: "credits" | "subscription" | null;
  period_months: number | null;
  tier_id: string | null;
}

const METHOD_LABEL: Record<Tx["payment_method"], string> = {
  mobile_money: "Mobile Money",
  card: "Card",
  manual_admin: "Manual top-up by HopeChat",
};

const fmtUgx = (n: number) => `UGX ${Number(n).toLocaleString("en-UG", { maximumFractionDigits: 0 })}`;

/**
 * Printable receipt for one payment. "Download PDF" uses the browser's
 * print dialog (Save as PDF), so it works on every phone and computer
 * without a PDF library. RLS limits rows to the viewer's own business.
 */
export function ReceiptView({ id }: { id: string }) {
  const [tx, setTx] = useState<Tx | null>(null);
  const [businessName, setBusinessName] = useState<string>("");
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const { data } = await supabase
        .from("payment_transactions")
        .select("id, business_id, amount_ugx, credits_added, payment_method, payment_reference, status, timestamp, purpose, period_months, tier_id")
        .eq("id", id)
        .maybeSingle();
      if (!data) return setState("missing");
      const row = data as Tx;
      setTx(row);
      const { data: biz } = await supabase.from("businesses").select("name").eq("id", row.business_id).maybeSingle();
      setBusinessName((biz as { name?: string } | null)?.name ?? "");
      setState("ready");
    })();
  }, [id]);

  if (state === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (state === "missing" || !tx) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background p-6 text-center">
        <p className="text-sm text-muted-foreground">This receipt doesn&apos;t exist or you don&apos;t have access to it.</p>
        <Link href="/settings?tab=billing" className="text-sm font-semibold text-primary hover:underline">
          Back to billing
        </Link>
      </div>
    );
  }

  const paid = tx.status === "success" || tx.status === "successful";
  const date = new Date(tx.timestamp);
  const receiptNo = `HC-${date.getFullYear()}-${tx.id.slice(0, 8).toUpperCase()}`;
  const item =
    tx.purpose === "subscription"
      ? `${tx.tier_id ? `${tx.tier_id[0].toUpperCase()}${tx.tier_id.slice(1)} plan` : "Subscription"}, ${tx.period_months ?? 1} month${(tx.period_months ?? 1) > 1 ? "s" : ""}`
      : `${Number(tx.credits_added).toLocaleString()} message credits`;

  return (
    <div className="min-h-screen bg-muted/40 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-2xl items-center justify-between px-4 print:hidden">
        <Link href="/settings?tab=billing" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Billing
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
        >
          <Download className="size-4" /> Download PDF
        </button>
      </div>

      <article className="mx-auto max-w-2xl rounded-2xl border border-border bg-white p-8 text-[#12322b] shadow-sm print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b border-[#dbe7e1] pb-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#0f7a55] text-white">
              <MessageSquare className="size-5" />
            </span>
            <div>
              <p className="text-lg font-bold leading-tight">HopeChat</p>
              <p className="text-xs text-[#5b7069]">HopeTech Solutions Ltd · Kampala, Uganda</p>
              <p className="text-xs text-[#5b7069]">info@hopechat.net · hopechat.net</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold uppercase tracking-wide">{paid ? "Receipt" : "Payment record"}</p>
            <p className="mt-1 font-mono text-xs text-[#5b7069]">{receiptNo}</p>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-6 py-6 text-sm">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5b7069]">Billed to</p>
            <p className="mt-1 font-semibold">{businessName || "Your business"}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5b7069]">Date</p>
            <p className="mt-1 font-semibold">
              {date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
            </p>
            <p className="text-xs text-[#5b7069]">{date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</p>
          </div>
        </section>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-[#dbe7e1] text-left text-[11px] uppercase tracking-wider text-[#5b7069]">
              <th className="py-2 font-semibold">Description</th>
              <th className="py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-[#dbe7e1]">
              <td className="py-3">{item}</td>
              <td className="py-3 text-right font-medium">{fmtUgx(tx.amount_ugx)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td className="pt-4 text-right font-semibold">{paid ? "Total paid" : "Total"}</td>
              <td className="pt-4 text-right text-lg font-bold">{fmtUgx(tx.amount_ugx)}</td>
            </tr>
          </tfoot>
        </table>

        <section className="mt-8 grid grid-cols-2 gap-4 rounded-xl bg-[#f4f9f6] p-4 text-xs print:bg-[#f4f9f6]">
          <div>
            <p className="font-semibold uppercase tracking-wider text-[#5b7069]">Payment method</p>
            <p className="mt-1 text-sm font-medium">{METHOD_LABEL[tx.payment_method] ?? tx.payment_method}</p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wider text-[#5b7069]">Status</p>
            <p className={`mt-1 text-sm font-semibold ${paid ? "text-[#0f7a55]" : tx.status === "pending" ? "text-[#b45309]" : "text-[#b91c1c]"}`}>
              {paid ? "Paid" : tx.status === "pending" ? "Pending" : "Failed"}
            </p>
          </div>
          {tx.payment_reference && (
            <div className="col-span-2">
              <p className="font-semibold uppercase tracking-wider text-[#5b7069]">Transaction reference</p>
              <p className="mt-1 break-all font-mono text-[11px]">{tx.payment_reference}</p>
            </div>
          )}
        </section>

        <footer className="mt-8 border-t border-[#dbe7e1] pt-4 text-center text-[11px] text-[#5b7069]">
          {paid
            ? "Thank you for your payment. Keep this receipt for your records."
            : "This payment has not been completed, so this is not a receipt."}{" "}
          Questions? Email info@hopechat.net.
        </footer>
      </article>
    </div>
  );
}
