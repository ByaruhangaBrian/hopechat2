import { LandingPage } from "@/components/landing/landing-page";
import { FAQS } from "@/components/landing/faq-data";
import { LANDING_ORIGIN } from "@/lib/site";

// Server entry for the marketing landing page. The interactive UI lives in
// src/components/landing/landing-page.tsx (a client component); structured
// data is rendered here so it ships in the server HTML for search engines.

const structuredData = [
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "HopeChat",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, Android, iOS",
    url: LANDING_ORIGIN,
    description:
      "WhatsApp CRM for African businesses: shared team inbox, AI assistant, broadcasts, bulk SMS, sales pipelines and no-code automations.",
    offers: {
      "@type": "Offer",
      price: "100000",
      priceCurrency: "UGX",
    },
    publisher: {
      "@type": "Organization",
      name: "HopeTech Solutions Ltd",
      url: LANDING_ORIGIN,
      email: "info@hopechat.net",
    },
  },
];

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        // Escape "<" so FAQ text can never close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <LandingPage />
    </>
  );
}
