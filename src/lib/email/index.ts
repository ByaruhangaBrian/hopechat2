import nodemailer, { type Transporter } from "nodemailer";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAdminAlert } from "@/lib/admin-alerts";
import { COMPANY } from "./layout";
import {
  creditReceiptEmail,
  expiryWarningEmail,
  demoRequestConfirmationEmail,
  demoRequestNotificationEmail,
  engagementReminderEmail,
  setupReminderEmail,
  signupReminderEmail,
  subscriptionReceiptEmail,
} from "./templates";
import type { RenderedEmail } from "./layout";

/** Where demo / setup-service requests are delivered. */
export const DEMO_REQUEST_RECIPIENT = "hopetechsolutionsltd@gmail.com";

/**
 * Canonical site origin for links in emails and payment redirects.
 * Prefers the documented NEXT_PUBLIC_SITE_URL; falls back to the legacy
 * NEXT_PUBLIC_APP_URL so existing deployments keep working; never returns
 * an empty string (which would produce a broken "http:///login" href).
 */
function appBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "";
  const cleaned = raw.trim().replace(/[/\\]+$/, "");
  return cleaned || "http://localhost:3000";
}

export interface EmailSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from_name: string;
  from_email: string;
}

export function isEmailConfigured(settings: EmailSettings): boolean {
  return Boolean(settings.host && settings.user && settings.password && settings.from_email);
}

export async function getEmailSettings(): Promise<EmailSettings> {
  const db = createAdminClient();
  const { data } = await db
    .from("system_settings")
    .select("value")
    .eq("id", "email_settings")
    .maybeSingle();

  const v = data?.value;

  return {
    host: v?.host || process.env.SMTP_HOST || "",
    port: v?.port ?? Number(process.env.SMTP_PORT ?? 587),
    secure: v?.secure ?? process.env.SMTP_SECURE === "true",
    user: v?.user || process.env.SMTP_USER || "",
    password: v?.password || process.env.SMTP_PASSWORD || "",
    from_name: v?.from_name || "HopeChat",
    from_email: v?.from_email || process.env.SMTP_FROM || "",
  };
}

function buildTransporter(settings: EmailSettings): Transporter {
  return nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: settings.user
      ? { user: settings.user, pass: settings.password }
      : undefined,
  });
}

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Where replies go. Defaults to info@hopechat.net so "reply to this
   *  email" reaches a person even when the sender is a no-reply box. */
  replyTo?: string;
  /** Business the email relates to, for admin-alert attribution. */
  businessId?: string | null;
}

/**
 * Send an email through the configured SMTP server. Never throws — failures
 * are logged and reported so callers (payment callbacks, lazy reminders)
 * can continue without breaking their primary flow.
 */
export async function sendEmail(input: SendEmailInput): Promise<{ ok: boolean; error?: string }> {
  const settings = await getEmailSettings();

  if (!isEmailConfigured(settings)) {
    console.warn("[email] SMTP not configured — skipping email to", input.to, input.subject);
    await logEmailAlert(input, false, "SMTP not configured", "critical");
    return { ok: false, error: "SMTP not configured" };
  }

  try {
    const transporter = buildTransporter(settings);
    await transporter.sendMail({
      from: `"${settings.from_name}" <${settings.from_email}>`,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
      replyTo: input.replyTo ?? COMPANY.email,
    });
    await logEmailAlert(input, true);
    return { ok: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[email] Failed to send email:", message);
    await logEmailAlert(input, false, message, "critical");
    return { ok: false, error: message };
  }
}

/** Record every email send attempt in the admin alerts section. */
async function logEmailAlert(
  input: SendEmailInput,
  ok: boolean,
  error?: string,
  severity: "info" | "warning" | "critical" = "info",
): Promise<void> {
  await createAdminAlert({
    alertType: "custom",
    businessId: input.businessId,
    severity,
    title: ok ? `Email sent — ${input.subject}` : `Email failed — ${input.subject}`,
    message: ok
      ? `Notification email sent to ${input.to}.`
      : `Notification email to ${input.to} failed${error ? `: ${error}` : "."}`,
    metadata: {
      type: "email_notification",
      to: input.to,
      subject: input.subject,
      ok,
      error: error ?? null,
    },
  });
}

type Result = Promise<{ ok: boolean; error?: string }>;

function send(to: string, email: RenderedEmail, extra: { businessId?: string | null; replyTo?: string } = {}): Result {
  return sendEmail({ to, subject: email.subject, text: email.text, html: email.html, ...extra });
}

const billingUrl = () => `${appBaseUrl()}/settings?tab=billing`;
const receiptUrl = (id?: string | null) => (id ? `${appBaseUrl()}/receipt/${id}` : null);
const recoverySignupLink = () => `${appBaseUrl()}/signup`;
const recoveryLoginLink = () => `${appBaseUrl()}/login`;
const greetingName = (fullName?: string | null, businessName?: string | null) =>
  fullName?.trim() || businessName?.trim() || "there";

export async function sendSubscriptionReceipt(input: {
  to: string;
  businessName: string;
  tierName: string;
  months: number;
  amountUgx: number;
  expiresOn: string;
  transactionId?: string | null;
  businessId?: string | null;
}): Result {
  return send(
    input.to,
    subscriptionReceiptEmail({ ...input, receiptUrl: receiptUrl(input.transactionId), billingUrl: billingUrl() }),
    { businessId: input.businessId },
  );
}

export async function sendCreditReceipt(input: {
  to: string;
  businessName: string;
  amountUgx: number;
  creditsAdded: number;
  transactionId?: string | null;
  businessId?: string | null;
}): Result {
  return send(
    input.to,
    creditReceiptEmail({ ...input, receiptUrl: receiptUrl(input.transactionId), billingUrl: billingUrl() }),
    { businessId: input.businessId },
  );
}

export async function sendExpiryWarning(input: {
  to: string;
  businessName: string;
  tierName: string;
  expiresOn: string;
  graceEndsOn: string;
  businessId?: string | null;
}): Result {
  return send(input.to, expiryWarningEmail({ ...input, billingUrl: billingUrl() }), { businessId: input.businessId });
}

export async function sendDemoRequestNotification(input: {
  name: string;
  businessName: string;
  companySize: string;
  phone: string;
  email: string;
  services: string[];
  message: string;
}): Result {
  // Replying to the team notification should go straight to the lead.
  return send(DEMO_REQUEST_RECIPIENT, demoRequestNotificationEmail(input), { replyTo: input.email });
}

export async function sendDemoRequestConfirmation(input: {
  to: string;
  name: string;
  businessName: string;
}): Result {
  return send(input.to, demoRequestConfirmationEmail(input));
}

/** Recovery email #1: typed an email on the signup form, never created an account. */
export async function sendSignupReminder(input: {
  to: string;
  fullName?: string | null;
  businessName?: string | null;
  businessId?: string | null;
}): Result {
  return send(
    input.to,
    signupReminderEmail({ name: greetingName(input.fullName, input.businessName), signupUrl: recoverySignupLink() }),
    { businessId: input.businessId },
  );
}

/** Recovery email #2: created an account but never finished onboarding. */
export async function sendSetupReminder(input: {
  to: string;
  fullName?: string | null;
  businessName?: string | null;
  businessId?: string | null;
}): Result {
  return send(
    input.to,
    setupReminderEmail({ name: greetingName(input.fullName, input.businessName), loginUrl: recoveryLoginLink() }),
    { businessId: input.businessId },
  );
}

/** Recovery email #3: finished onboarding but no activity yet. */
export async function sendEngagementReminder(input: {
  to: string;
  fullName?: string | null;
  businessName?: string | null;
  businessId?: string | null;
}): Result {
  return send(
    input.to,
    engagementReminderEmail({ name: greetingName(input.fullName, input.businessName), loginUrl: recoveryLoginLink() }),
    { businessId: input.businessId },
  );
}
