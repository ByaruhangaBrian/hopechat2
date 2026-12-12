import { notFound } from "next/navigation";
import {
  creditReceiptEmail,
  demoRequestConfirmationEmail,
  demoRequestNotificationEmail,
  engagementReminderEmail,
  expiryWarningEmail,
  setupReminderEmail,
  signupReminderEmail,
  subscriptionReceiptEmail,
} from "@/lib/email/templates";

export const metadata = { robots: { index: false, follow: false } };

const base = "https://app.hopechat.net";

/**
 * Development-only gallery of every email HopeChat sends, rendered with
 * sample data. 404s outside `next dev`. Open /dev/emails?e=<key>&text=1
 * to see the plain-text version.
 */
export default async function EmailPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; text?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { e, text } = await searchParams;

  const emails = {
    "subscription-receipt": subscriptionReceiptEmail({
      businessName: "Chapaa Networks",
      tierName: "Silver",
      months: 3,
      amountUgx: 450000,
      expiresOn: "2027-03-12",
      receiptUrl: `${base}/receipt/sample`,
      billingUrl: `${base}/settings?tab=billing`,
    }),
    "credit-receipt": creditReceiptEmail({
      businessName: "Chapaa Networks",
      amountUgx: 50000,
      creditsAdded: 1000,
      receiptUrl: `${base}/receipt/sample`,
      billingUrl: `${base}/settings?tab=billing`,
    }),
    "expiry-warning": expiryWarningEmail({
      businessName: "Chapaa Networks",
      tierName: "Silver",
      expiresOn: "2026-12-18",
      graceEndsOn: "2026-12-25",
      billingUrl: `${base}/settings?tab=billing`,
    }),
    "demo-notification": demoRequestNotificationEmail({
      name: "Amina Nakato",
      businessName: "Nakato Fashions",
      companySize: "2-10",
      phone: "+256 700 000 000",
      email: "amina@example.com",
      services: ["meta-config", "ai-training"],
      message: "We get 200 WhatsApp messages a day and can't keep up.",
    }),
    "demo-confirmation": demoRequestConfirmationEmail({ name: "Amina Nakato", businessName: "Nakato Fashions" }),
    "signup-reminder": signupReminderEmail({ name: "Amina", signupUrl: `${base}/signup` }),
    "setup-reminder": setupReminderEmail({ name: "Amina", loginUrl: `${base}/login` }),
    "engagement-reminder": engagementReminderEmail({ name: "Chapaa Networks", loginUrl: `${base}/login` }),
  };
  type Key = keyof typeof emails;
  const keys = Object.keys(emails) as Key[];
  const current: Key = e && e in emails ? (e as Key) : keys[0];
  const email = emails[current];

  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "system-ui, sans-serif" }}>
      <nav style={{ width: 240, borderRight: "1px solid #e3ebe7", padding: 16, background: "#fafcfb" }}>
        <p style={{ fontWeight: 700, margin: "0 0 12px" }}>Emails ({keys.length})</p>
        {keys.map((k) => (
          <a
            key={k}
            href={`?e=${k}`}
            style={{
              display: "block",
              padding: "6px 8px",
              borderRadius: 6,
              fontSize: 13,
              color: k === current ? "#007c56" : "#3d4f48",
              background: k === current ? "#e8f5ef" : "transparent",
              fontWeight: k === current ? 600 : 400,
              textDecoration: "none",
            }}
          >
            {k}
          </a>
        ))}
      </nav>
      <main style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "10px 16px", borderBottom: "1px solid #e3ebe7", fontSize: 13 }}>
          <strong>Subject:</strong> {email.subject}{" "}
          <a href={`?e=${current}${text ? "" : "&text=1"}`} style={{ marginLeft: 12, color: "#007c56" }}>
            {text ? "Show HTML" : "Show plain text"}
          </a>
        </div>
        {text ? (
          <pre style={{ padding: 16, whiteSpace: "pre-wrap", fontSize: 13 }}>{email.text}</pre>
        ) : (
          <iframe title={current} srcDoc={email.html} style={{ flex: 1, border: 0, minHeight: 900 }} />
        )}
      </main>
    </div>
  );
}
