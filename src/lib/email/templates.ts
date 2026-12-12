// Content of every HopeChat email. Pure functions (no sending, no DB) so
// the dev preview page at /dev/emails can render them all.

import { renderEmail, type RenderedEmail } from "./layout";

/** "2027-01-12" → "12 January 2027". Leaves anything else untouched. */
export function prettyDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export const ugx = (n: number) => `UGX ${Math.round(n).toLocaleString("en-US")}`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/* ------------------------------------------------------------- billing */

export function subscriptionReceiptEmail(i: {
  businessName: string;
  tierName: string;
  months: number;
  amountUgx: number;
  expiresOn: string;
  receiptUrl?: string | null;
  billingUrl: string;
}): RenderedEmail {
  return renderEmail({
    subject: `Payment received: ${i.tierName} plan is active`,
    preheader: `${ugx(i.amountUgx)} paid. Your ${i.tierName} plan runs until ${prettyDate(i.expiresOn)}.`,
    eyebrow: "Payment received",
    title: `Your ${i.tierName} plan is active`,
    audience: { kind: "account", businessName: i.businessName },
    blocks: [
      { type: "p", text: `Thank you, **${i.businessName}**. We've received your payment and your plan is active right away.` },
      {
        type: "details",
        rows: [
          ["Plan", i.tierName],
          ["Billing period", plural(i.months, "month")],
          ["Active until", prettyDate(i.expiresOn)],
        ],
        highlight: ["Amount paid", ugx(i.amountUgx)],
      },
      i.receiptUrl
        ? { type: "button", label: "View receipt", href: i.receiptUrl }
        : { type: "button", label: "View billing", href: i.billingUrl },
      { type: "p", text: "You can download a PDF receipt for your records any time from Settings → Plan & Billing." },
    ],
  });
}

export function creditReceiptEmail(i: {
  businessName: string;
  amountUgx: number;
  creditsAdded: number;
  receiptUrl?: string | null;
  billingUrl: string;
}): RenderedEmail {
  const credits = i.creditsAdded.toLocaleString("en-US");
  return renderEmail({
    subject: `${credits} credits added to your account`,
    preheader: `${ugx(i.amountUgx)} paid. Your new credits are ready to use.`,
    eyebrow: "Payment received",
    title: `${credits} credits added`,
    audience: { kind: "account", businessName: i.businessName },
    blocks: [
      { type: "p", text: `Thank you, **${i.businessName}**. Your credits are in your account and ready to use for AI replies, broadcasts and SMS.` },
      {
        type: "details",
        rows: [["Credits added", credits]],
        highlight: ["Amount paid", ugx(i.amountUgx)],
      },
      i.receiptUrl
        ? { type: "button", label: "View receipt", href: i.receiptUrl }
        : { type: "button", label: "View billing", href: i.billingUrl },
    ],
  });
}

export function expiryWarningEmail(i: {
  businessName: string;
  tierName: string;
  expiresOn: string;
  graceEndsOn: string;
  billingUrl: string;
}): RenderedEmail {
  return renderEmail({
    subject: `Your ${i.tierName} plan ends on ${prettyDate(i.expiresOn)}`,
    preheader: `Renew before ${prettyDate(i.graceEndsOn)} to keep your WhatsApp replies running.`,
    eyebrow: "Renewal reminder",
    title: "Your plan is about to end",
    audience: { kind: "account", businessName: i.businessName },
    blocks: [
      { type: "p", text: `Hi **${i.businessName}**, your **${i.tierName}** plan is coming to an end. Renew now so your AI replies, automations and broadcasts keep working without a break.` },
      {
        type: "details",
        rows: [
          ["Plan", i.tierName],
          ["Plan ends", prettyDate(i.expiresOn)],
          ["Grace period ends", prettyDate(i.graceEndsOn)],
        ],
      },
      { type: "button", label: "Renew my plan", href: i.billingUrl },
      { type: "note", tone: "warning", text: `If the plan isn't renewed by **${prettyDate(i.graceEndsOn)}**, your account is paused until you renew.` },
      { type: "p", text: "You can pay with MTN Mobile Money, Airtel Money or card." },
    ],
  });
}

/* ---------------------------------------------------------------- demo */

/** Mirrors SERVICE_OPTIONS on /request-demo. */
const SERVICE_LABELS: Record<string, string> = {
  "meta-config": "WhatsApp API setup",
  "automation-setup": "Automation setup",
  "ai-training": "AI assistant training",
  "broadcast-setup": "Broadcast & campaign setup",
  "team-training": "Team training",
  integrations: "Custom integrations",
  other: "Other",
};

export function demoRequestNotificationEmail(i: {
  name: string;
  businessName: string;
  companySize: string;
  phone: string;
  email: string;
  services: string[];
  message: string;
}): RenderedEmail {
  return renderEmail({
    subject: `New demo request: ${i.businessName}`,
    preheader: `${i.name} (${i.companySize}) wants a demo. Reply within 1 business day.`,
    eyebrow: "New lead",
    title: "New demo request",
    audience: { kind: "internal" },
    blocks: [
      { type: "p", text: `**${i.name}** from **${i.businessName}** asked for a demo on hopechat.net. We promised a reply within 1 business day.` },
      {
        type: "details",
        rows: [
          ["Name", i.name],
          ["Business", i.businessName],
          ["Company size", i.companySize || "-"],
          ["Phone / WhatsApp", i.phone || "-"],
          ["Email", i.email],
          ["Interested in", i.services.length ? i.services.map((x) => SERVICE_LABELS[x] ?? x).join(", ") : "-"],
        ],
      },
      ...(i.message ? [{ type: "note" as const, text: `“${i.message}”` }] : []),
      { type: "button", label: `Email ${firstName(i.name)}`, href: `mailto:${i.email}` },
      ...(i.phone
        ? [{ type: "link" as const, label: `Message on WhatsApp (${i.phone})`, href: `https://wa.me/${i.phone.replace(/\D/g, "")}` }]
        : []),
    ],
  });
}

export function demoRequestConfirmationEmail(i: { name: string; businessName: string }): RenderedEmail {
  return renderEmail({
    subject: "We got your demo request",
    preheader: "We'll be in touch within 1 business day to set up your demo.",
    eyebrow: "Demo request received",
    title: `Thanks, ${firstName(i.name)}. We'll be in touch soon`,
    audience: { kind: "lead" },
    blocks: [
      { type: "p", text: `Thanks for your interest in HopeChat for **${i.businessName}**. Here's what happens next:` },
      {
        type: "steps",
        items: [
          { title: "We contact you within 1 business day", text: "By phone, WhatsApp or email, whichever you prefer." },
          { title: "A short, live demo", text: "We show HopeChat answering customers like yours on WhatsApp." },
          { title: "We can set it all up for you", text: "If you like it, our team connects your number and trains your AI assistant." },
        ],
      },
      { type: "p", text: "Need us sooner? WhatsApp or call **+256 763 149 276**." },
    ],
  });
}

/* ------------------------------------------------------- onboarding */

export function signupReminderEmail(i: { name: string; signupUrl: string }): RenderedEmail {
  return renderEmail({
    subject: "Your HopeChat account is one step away",
    preheader: "Finish signing up in under a minute. Your 14-day free trial is waiting.",
    eyebrow: "Finish signing up",
    title: "You're almost there",
    audience: { kind: "lead" },
    blocks: [
      { type: "p", text: `Hi **${i.name}**, you started creating a HopeChat account but didn't quite finish. It takes less than a minute to complete, and your **14-day free trial** starts as soon as you do.` },
      { type: "p", text: "With HopeChat, your business can:" },
      {
        type: "steps",
        items: [
          { title: "Reply to customers on WhatsApp instantly", text: "An AI assistant answers common questions day and night." },
          { title: "Keep every chat and contact in one place", text: "Your whole team shares one inbox." },
          { title: "Send offers to all your customers at once", text: "Broadcasts through the official WhatsApp Business API." },
        ],
      },
      { type: "button", label: "Finish signing up", href: i.signupUrl },
    ],
  });
}

export function setupReminderEmail(i: { name: string; loginUrl: string }): RenderedEmail {
  return renderEmail({
    subject: "Finish setting up HopeChat in 3 steps",
    preheader: "Your account is ready. Connect WhatsApp and you're live.",
    eyebrow: "Finish your setup",
    title: "Three steps to go live",
    audience: { kind: "account" },
    blocks: [
      { type: "p", text: `Hi **${i.name}**, your HopeChat account is ready, but your workspace isn't set up yet. Three steps and you're live:` },
      {
        type: "steps",
        items: [
          { title: "Sign in and name your workspace" },
          { title: "Connect your WhatsApp number", text: "Through the official WhatsApp Business API. You can keep using your phone app." },
          { title: "Switch on your AI assistant", text: "It greets customers and answers common questions for you." },
        ],
      },
      { type: "button", label: "Finish setup", href: i.loginUrl },
      { type: "note", text: "**Prefer we do it for you?** Reply to this email and our concierge setup team will get you live." },
    ],
  });
}

export function engagementReminderEmail(i: { name: string; loginUrl: string }): RenderedEmail {
  return renderEmail({
    subject: "3 quick wins to try in HopeChat this week",
    preheader: "Connect WhatsApp, add one automation, send your first broadcast.",
    eyebrow: "Getting started",
    title: "Get your first results from HopeChat",
    audience: { kind: "account" },
    blocks: [
      { type: "p", text: `Hi **${i.name}**, your workspace is ready but hasn't had any activity yet. Here are the three steps we recommend first:` },
      {
        type: "steps",
        items: [
          { title: "Connect WhatsApp and turn on the AI welcome", text: "New customers get an instant, friendly reply." },
          { title: "Create one automation", text: "For example, auto-reply with your prices or opening hours." },
          { title: "Import contacts and send a broadcast", text: "Tell your customers about an offer in one send." },
        ],
      },
      { type: "button", label: "Open your dashboard", href: i.loginUrl },
      { type: "note", text: "**Want us to set it up for you?** Reply to this email to book a free setup session." },
    ],
  });
}
