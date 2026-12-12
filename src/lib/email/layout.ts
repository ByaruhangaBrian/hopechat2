// Shared, branded layout for every HopeChat email.
//
// Email clients (Gmail, Outlook, Apple Mail, phones) ignore most modern
// CSS, so this is table-based HTML with inline styles only: no flexbox,
// no CSS variables, no gradients that Outlook drops. Every block has a
// plain-text twin so the text/plain part reads well too.

import { LANDING_ORIGIN } from "@/lib/site";

export const BRAND = {
  green: "#007c56", // app primary, oklch(0.5 0.15 170)
  greenDark: "#005c40",
  greenSoft: "#e8f5ef",
  greenLine: "#c7e6d8",
  ink: "#10231c",
  body: "#3d4f48",
  muted: "#6b7c75",
  line: "#e3ebe7",
  canvas: "#f3f7f5",
  amber: "#9a5b00",
  amberSoft: "#fff6e5",
  amberLine: "#f3dcae",
} as const;

export const COMPANY = {
  product: "HopeChat",
  legal: "HopeTech Solutions Ltd",
  city: "Kampala, Uganda",
  email: "info@hopechat.net",
  phone: "+256 763 149 276",
  site: LANDING_ORIGIN,
};

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;",
  );
}

/* ---------------------------------------------------------------- blocks */

export type Block =
  | { type: "p"; text: string } // plain text, escaped, **bold** allowed
  | { type: "details"; rows: [string, string][]; highlight?: [string, string] }
  | { type: "steps"; items: { title: string; text?: string }[] }
  | { type: "button"; label: string; href: string }
  | { type: "note"; text: string; tone?: "info" | "warning" }
  | { type: "link"; label: string; href: string };

/** Escape, then allow **bold** — the only formatting templates need. */
function rich(text: string): string {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, `<strong style="color:${BRAND.ink};font-weight:600;">$1</strong>`);
}

const plain = (text: string) => text.replace(/\*\*(.+?)\*\*/g, "$1");

function blockHtml(b: Block): string {
  switch (b.type) {
    case "p":
      return `<p style="margin:0 0 16px;font-family:${FONT};font-size:15px;line-height:1.6;color:${BRAND.body};">${rich(b.text)}</p>`;

    case "details": {
      const rows = b.rows
        .map(
          ([k, v], i) => `<tr>
  <td style="padding:11px 16px;${i ? `border-top:1px solid ${BRAND.line};` : ""}font-family:${FONT};font-size:13px;color:${BRAND.muted};width:42%;">${escapeHtml(k)}</td>
  <td style="padding:11px 16px;${i ? `border-top:1px solid ${BRAND.line};` : ""}font-family:${FONT};font-size:14px;color:${BRAND.ink};font-weight:600;text-align:right;">${escapeHtml(v)}</td>
</tr>`,
        )
        .join("");
      const total = b.highlight
        ? `<tr>
  <td style="padding:13px 16px;background-color:${BRAND.greenSoft};border-top:1px solid ${BRAND.greenLine};font-family:${FONT};font-size:13px;color:${BRAND.greenDark};font-weight:600;">${escapeHtml(b.highlight[0])}</td>
  <td style="padding:13px 16px;background-color:${BRAND.greenSoft};border-top:1px solid ${BRAND.greenLine};font-family:${FONT};font-size:17px;color:${BRAND.greenDark};font-weight:700;text-align:right;">${escapeHtml(b.highlight[1])}</td>
</tr>`
        : "";
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${BRAND.line};border-radius:10px;border-collapse:separate;overflow:hidden;margin:4px 0 20px;">${rows}${total}</table>`;
    }

    case "steps":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;">${b.items
        .map(
          (s, i) => `<tr>
  <td valign="top" style="padding:0 12px 14px 0;width:28px;">
    <div style="width:26px;height:26px;line-height:26px;border-radius:13px;background-color:${BRAND.greenSoft};color:${BRAND.green};font-family:${FONT};font-size:13px;font-weight:700;text-align:center;">${i + 1}</div>
  </td>
  <td valign="top" style="padding:3px 0 14px;font-family:${FONT};">
    <div style="font-size:15px;font-weight:600;color:${BRAND.ink};line-height:1.4;">${escapeHtml(s.title)}</div>
    ${s.text ? `<div style="font-size:13px;color:${BRAND.muted};line-height:1.5;margin-top:2px;">${escapeHtml(s.text)}</div>` : ""}
  </td>
</tr>`,
        )
        .join("")}</table>`;

    case "button":
      // Bulletproof button: the <a> carries the padding so the whole
      // area is clickable, and Outlook still gets a solid green cell.
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;">
  <tr><td align="center" bgcolor="${BRAND.green}" style="border-radius:8px;background-color:${BRAND.green};">
    <a href="${escapeHtml(b.href)}" target="_blank" style="display:inline-block;padding:13px 26px;font-family:${FONT};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(b.label)} &rarr;</a>
  </td></tr>
</table>`;

    case "note": {
      const warn = b.tone === "warning";
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;">
  <tr><td style="padding:12px 14px;border-radius:8px;background-color:${warn ? BRAND.amberSoft : BRAND.greenSoft};border:1px solid ${warn ? BRAND.amberLine : BRAND.greenLine};font-family:${FONT};font-size:13px;line-height:1.55;color:${warn ? BRAND.amber : BRAND.greenDark};">${rich(b.text)}</td></tr>
</table>`;
    }

    case "link":
      return `<p style="margin:0 0 16px;font-family:${FONT};font-size:14px;"><a href="${escapeHtml(b.href)}" target="_blank" style="color:${BRAND.green};font-weight:600;text-decoration:underline;">${escapeHtml(b.label)}</a></p>`;
  }
}

function blockText(b: Block): string {
  switch (b.type) {
    case "p":
      return plain(b.text);
    case "details":
      return [...b.rows, ...(b.highlight ? [b.highlight] : [])].map(([k, v]) => `${k}: ${v}`).join("\n");
    case "steps":
      return b.items.map((s, i) => `${i + 1}. ${s.title}${s.text ? ` - ${s.text}` : ""}`).join("\n");
    case "button":
    case "link":
      return `${b.label}: ${b.href}`;
    case "note":
      return plain(b.text);
  }
}

/* ---------------------------------------------------------------- layout */

export type Audience =
  | { kind: "account"; businessName?: string | null } // existing customers
  | { kind: "lead" } // started signup or asked for a demo
  | { kind: "internal" }; // HopeChat team only

export interface EmailContent {
  subject: string;
  /** Inbox preview line shown after the subject. Keep under ~90 chars. */
  preheader: string;
  /** Small label above the title, e.g. "Payment received". */
  eyebrow?: string;
  title: string;
  blocks: Block[];
  audience: Audience;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

function footerReason(a: Audience): string {
  if (a.kind === "account") {
    return a.businessName
      ? `You're receiving this because you have a HopeChat account for ${a.businessName}.`
      : "You're receiving this because you have a HopeChat account.";
  }
  if (a.kind === "lead") {
    return "You're receiving this because this email address was entered on hopechat.net. If that wasn't you, you can ignore this email.";
  }
  return "Internal notification for the HopeChat team.";
}

export function renderEmail(c: EmailContent): RenderedEmail {
  const logo = `${COMPANY.site}/icon-192.png`;
  const reason = footerReason(c.audience);

  const html = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(c.subject)}</title>
<style>
  @media (max-width:620px) {
    .hc-card { border-radius:0 !important; }
    .hc-pad { padding-left:22px !important; padding-right:22px !important; }
  }
  a { color:${BRAND.green}; }
</style>
</head>
<body style="margin:0;padding:0;background-color:${BRAND.canvas};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(c.preheader)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${BRAND.canvas};">
  <tr><td align="center" style="padding:28px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" class="hc-card" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid ${BRAND.line};border-radius:14px;border-collapse:separate;overflow:hidden;">
      <tr><td style="height:4px;line-height:4px;font-size:0;background-color:${BRAND.green};">&nbsp;</td></tr>
      <tr><td class="hc-pad" style="padding:22px 36px 0;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="padding-right:10px;" valign="middle">
            <a href="${COMPANY.site}" target="_blank" style="text-decoration:none;">
              <img src="${logo}" width="32" height="32" alt="HopeChat" style="display:block;width:32px;height:32px;border:0;border-radius:8px;background-color:${BRAND.green};color:#ffffff;font-family:${FONT};font-size:11px;">
            </a>
          </td>
          <td valign="middle" style="font-family:${FONT};font-size:18px;font-weight:700;color:${BRAND.ink};letter-spacing:-0.2px;">HopeChat</td>
        </tr></table>
      </td></tr>
      <tr><td class="hc-pad" style="padding:26px 36px 8px;">
        ${c.eyebrow ? `<p style="margin:0 0 6px;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:${BRAND.green};">${escapeHtml(c.eyebrow)}</p>` : ""}
        <h1 style="margin:0 0 18px;font-family:${FONT};font-size:24px;line-height:1.3;font-weight:700;color:${BRAND.ink};letter-spacing:-0.3px;">${escapeHtml(c.title)}</h1>
        ${c.blocks.map(blockHtml).join("\n")}
      </td></tr>
      ${c.audience.kind === "internal" ? "" : `<tr><td class="hc-pad" style="padding:0 36px 28px;">
        <p style="margin:0;font-family:${FONT};font-size:15px;line-height:1.6;color:${BRAND.body};">The HopeChat team</p>
      </td></tr>`}
      <tr><td class="hc-pad" style="padding:20px 36px 24px;background-color:#fafcfb;border-top:1px solid ${BRAND.line};">
        ${c.audience.kind === "internal" ? "" : `<p style="margin:0 0 8px;font-family:${FONT};font-size:12px;line-height:1.6;color:${BRAND.muted};">
          Questions? Reply to this email, write to <a href="mailto:${COMPANY.email}" style="color:${BRAND.green};text-decoration:none;font-weight:600;">${COMPANY.email}</a> or WhatsApp us on ${COMPANY.phone}.
        </p>`}
        <p style="margin:0 0 8px;font-family:${FONT};font-size:12px;line-height:1.6;color:${BRAND.muted};">${escapeHtml(reason)}</p>
        <p style="margin:0;font-family:${FONT};font-size:12px;line-height:1.6;color:#94a39d;">
          ${COMPANY.legal} &middot; ${COMPANY.city} &middot; <a href="${COMPANY.site}" target="_blank" style="color:#94a39d;text-decoration:underline;">hopechat.net</a>
        </p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [
    c.title,
    "",
    ...c.blocks.map(blockText).flatMap((t) => [t, ""]),
    ...(c.audience.kind === "internal" ? [] : ["The HopeChat team", ""]),
    "--",
    ...(c.audience.kind === "internal" ? [] : [`Questions? Reply to this email, write to ${COMPANY.email} or WhatsApp ${COMPANY.phone}.`]),
    reason,
    `${COMPANY.legal}, ${COMPANY.city} · ${COMPANY.site}`,
  ].join("\n");

  return { subject: c.subject, html, text };
}
