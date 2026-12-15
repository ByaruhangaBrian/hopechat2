import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

import { ThemeProvider } from "@/components/theme-provider";
import { ServiceWorkerRegistration } from "@/components/pwa/service-worker-registration";
import { LANDING_ORIGIN } from "@/lib/site";

// One family for the whole product. Archivo has a width axis: body copy runs
// at normal width, headlines condense (see .hc-display in globals.css).
const archivo = Archivo({
  variable: "--font-sans",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

const SITE_DESCRIPTION =
  "WhatsApp CRM for African businesses: shared team inbox, AI assistant, broadcasts, bulk SMS, sales pipelines and no-code automations on the official WhatsApp Business API. Pay with Mobile Money or card.";

export const metadata: Metadata = {
  metadataBase: new URL(LANDING_ORIGIN),
  title: {
    default: "HopeChat — WhatsApp CRM, AI Assistant & Broadcasts for Africa",
    template: "%s — HopeChat",
  },
  description: SITE_DESCRIPTION,
  // Public pages are indexable by default. The authed app, auth pages and
  // admin opt out in their own layouts, and every non-public host (app.*,
  // dev.*, previews) is covered by robots.txt plus an X-Robots-Tag header
  // set in next.config.ts.
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    siteName: "HopeChat",
    title: "HopeChat — WhatsApp CRM, AI Assistant & Broadcasts for Africa",
    description: SITE_DESCRIPTION,
    url: "/",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "HopeChat — WhatsApp CRM for African businesses",
    description: SITE_DESCRIPTION,
  },
  icons: {
    icon: [{ url: "/icon" }],
    apple: [{ url: "/apple-touch-icon.png" }],
  },
  applicationName: "HopeChat",
  // Declares the PWA to iOS, which otherwise ignores manifest.webmanifest
  // entirely and falls back to guessing from the title tag.
  appleWebApp: {
    capable: true,
    title: "HopeChat",
    statusBarStyle: "default",
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#f4f9f6",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${archivo.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full bg-background font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <ServiceWorkerRegistration />
          <Toaster
            position="top-right"
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
