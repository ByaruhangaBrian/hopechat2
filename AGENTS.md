<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Project conventions

- **Landing page parity**: whenever a new feature or service is added to the business app (dashboard), the marketing landing page (`src/components/landing/landing-page.tsx`, rendered by `src/app/page.tsx`; FAQ entries in `src/components/landing/faq-data.ts`) must mention it — update the Features section, Pricing section, FAQs, or footer as appropriate. Do not ship a feature without landing-page copy for it.
