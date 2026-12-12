import { describe, expect, it } from "vitest";
import { creditReceiptEmail, demoRequestNotificationEmail, prettyDate, subscriptionReceiptEmail } from "./templates";

describe("email templates", () => {
  it("escapes names that come from users", () => {
    const e = creditReceiptEmail({
      businessName: `<script>alert("x")</script>`,
      amountUgx: 50000,
      creditsAdded: 1000,
      billingUrl: "https://app.hopechat.net/settings?tab=billing",
    });
    expect(e.html).not.toContain("<script>alert");
    expect(e.html).toContain("&lt;script&gt;");
  });

  it("links to the receipt when there is a transaction", () => {
    const e = subscriptionReceiptEmail({
      businessName: "Chapaa Networks",
      tierName: "Silver",
      months: 3,
      amountUgx: 450000,
      expiresOn: "2027-03-12",
      receiptUrl: "https://app.hopechat.net/receipt/abc",
      billingUrl: "https://app.hopechat.net/settings?tab=billing",
    });
    expect(e.html).toContain('href="https://app.hopechat.net/receipt/abc"');
    expect(e.text).toContain("View receipt: https://app.hopechat.net/receipt/abc");
    expect(e.text).toContain("Amount paid: UGX 450,000");
    expect(e.text).toContain("12 March 2027");
    expect(e.text).not.toContain("**");
  });

  it("shows readable service names to the team", () => {
    const e = demoRequestNotificationEmail({
      name: "Amina Nakato",
      businessName: "Nakato Fashions",
      companySize: "2-10",
      phone: "+256 700 000 000",
      email: "amina@example.com",
      services: ["meta-config", "ai-training"],
      message: "",
    });
    expect(e.text).toContain("Interested in: WhatsApp API setup, AI assistant training");
    expect(e.html).toContain("https://wa.me/256700000000");
  });

  it("formats ISO dates and leaves other strings alone", () => {
    expect(prettyDate("2026-12-25")).toBe("25 December 2026");
    expect(prettyDate("")).toBe("");
  });
});
