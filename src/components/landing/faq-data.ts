// Landing-page FAQ content. Shared by the FAQ section (client) and the
// FAQPage structured data rendered by the server page (src/app/page.tsx).
export const FAQS: { q: string; a: string }[] = [
  {
    q: "What is HopeChat?",
    a: "HopeChat is a WhatsApp CRM and automation platform that helps businesses automate customer conversations, follow up on leads instantly, run broadcast campaigns, and build no-code workflows — all powered by the official WhatsApp Business API. It includes a shared inbox, AI assistant, knowledge base, chatbot builder, and native integrations for Google Sheets and Cal.com.",
  },
  {
    q: "Can I use my existing WhatsApp phone number?",
    a: "Yes. Connect the same WhatsApp number you already use — no new SIM, no lost history. Keep using the WhatsApp Business app on your phone while HopeChat runs automations alongside it. Official Meta-approved coexistence.",
  },
  {
    q: "Do I need coding skills to use HopeChat?",
    a: "No. HopeChat is built for non-technical users. You can set up automations, train the AI on your business documents, and manage your team inbox without writing a single line of code. If you do have a developer, we also provide a full REST API.",
  },
  {
    q: "How does the AI train on my business data?",
    a: "Upload your PDFs, documents, product catalogs, and website links directly into your knowledge base. HopeChat indexes your content and feeds relevant snippets to the AI engine so answers reflect your real prices, inventory, and policies without hallucinations.",
  },
  {
    q: "Can I test my AI assistant before customers talk to it?",
    a: "Yes. Open AI Hub → Try it and chat with your assistant exactly as a customer would. It uses your saved instructions, knowledge and spreadsheets, but nothing is sent on WhatsApp. Not sure what to tell it? \"Help me write it\" asks for your business name, tone and anything it must never say, and writes the instructions for you. Each test reply uses one AI credit, like a real reply.",
  },
  {
    q: "Do I need Meta's WhatsApp Manager to create message templates?",
    a: "No. Create templates in Settings → Templates and HopeChat sends them to Meta for approval. As you type, it checks what Meta usually rejects (blanks in the wrong place, missing examples, the wrong category) and shows a WhatsApp-style preview. Approval usually takes minutes; if Meta rejects one, you see the reason in plain words.",
  },
  {
    q: "Can HopeChat send SMS as well as WhatsApp messages?",
    a: "Yes. In addition to WhatsApp broadcasts, HopeChat sends bulk SMS campaigns through the same dashboard, so you can reach contacts who aren't on WhatsApp. Both channels use credit-based pricing and report delivery status.",
  },
  {
    q: "Can I install HopeChat on my phone like a normal app?",
    a: "Yes. HopeChat is a Progressive Web App. On Android and desktop Chrome or Edge you'll see an install banner the first time you sign in — tap Install App and it lands on your home screen. On iPhone or iPad, tap the Share button and choose 'Add to Home Screen'. Either way it launches full-screen with no browser address bar, supports home-screen shortcuts to your inbox, broadcasts, and contacts, and updates the moment we deploy — no app store in the loop.",
  },
  {
    q: "How quickly can my team find their way around?",
    a: "Very quickly. Your dashboard shows a short setup checklist (connect WhatsApp, add contacts, train your AI assistant, create an automation, send a broadcast) that ticks itself off as you go. Press Ctrl + K (⌘ + K on Mac) anywhere to jump straight to any page, setting, contact or conversation, and on phones the main sections sit in a bottom tab bar with your unread count.",
  },
  {
    q: "What happens if I don't finish my signup or setup right away?",
    a: "No pressure — you can pause and pick up where you left off anytime. If you start creating an account or setting up your workspace and stop before finishing, our team will follow up with a friendly reminder (by email, easily opt-outable) and offer a free guided setup session so you can get live without the guesswork.",
  },
  {
    q: "How do notifications work in HopeChat?",
    a: "HopeChat features a live notification bell right next to your account icon. For business workspaces, it instantly surfaces urgent action items: new customer messages, AI handoffs waiting for human takeover, WhatsApp channel disconnections, low credit balances, and subscription renewal reminders. For super admins, it provides system-wide health alerts across all tenants. You can also turn on phone and desktop push notifications (Settings → Profile) so your team gets an alert when a customer needs a person, even when HopeChat is closed. Choose between only chats that need you or every new message, and hide message text on your lock screen if you prefer. On iPhone, add HopeChat to your home screen first.",
  },
  {
    q: "Can I automatically send a practice drill or timed test when a customer texts me?",
    a: "Yes. Create practice drills and timed tests, then attach any test to your automation triggers. When a customer sends a keyword or matches a rule, HopeChat dispatches the test instantly — questions are delivered one at a time via WhatsApp buttons, with answers and scoring handled automatically. Each completed attempt uses one credit, which you can top up any time from the Billing section.",
  },
  {
    q: "Can HopeChat route a customer to the right test based on their answers?",
    a: "Yes. Set up the screening once (for example: which class? → which subject?) and place each test in its class-and-subject box. A student sends a keyword such as TEST, answers the two questions, and is routed straight into the matching test. Idle sessions close automatically after your configured timeout so they never block the next student, and every completed test attempt uses one credit from your plan.",
  },
  {
    q: "Can HopeChat turn a past paper into a WhatsApp quiz?",
    a: "Yes. Upload a past paper as a PDF or a photo and the AI pulls out the multiple-choice questions, works out the answers and adds a short explanation for each. Nothing is saved until you check it, and questions the AI isn't sure about are highlighted. Reading a paper uses a few credits (the exact cost is shown before you upload), and only when questions are found. You can also type questions or paste them from Word for free.",
  },
  {
    q: "Can my AI assistant offer a test mid-conversation?",
    a: "Yes. When a customer mentions they want to take a test or quiz, the AI assistant recognizes the intent and offers the right test with a confirmation question — Start / Not Now buttons. Nothing starts until the customer confirms, so a passing mention of 'test' never triggers an exam by accident. You control it with a single switch in Test Settings, and the confirmation reply costs one AI credit while the finished attempt costs one test credit.",
  },
  {
    q: "Do I get receipts for my payments?",
    a: "Yes. Every successful Mobile Money or card payment has a receipt under Settings → Plan & Billing → Transaction history. Open it and choose Download PDF to save or print it for your accounts. Each receipt shows your business name, the date, the payment method and reference, and what you paid for.",
  },
  {
    q: "Can customers look up their own records from my Google Sheet?",
    a: "Yes. Connect a Google Sheet (order status, exam results, balances, prices) and the AI answers from it on WhatsApp. Paste the sheet link and press Check sheet, and HopeChat confirms it can read it, then you pick the search column and the columns it may share from the sheet's real headers. For private data, choose a phone column: a row is only shared when its phone number matches the WhatsApp number asking, so a parent sees only their own child's results. IDs must match exactly, so nobody can guess their way into other rows, and a free Try it box shows exactly what a customer would get. Each lookup uses one credit, only when the sheet is actually read.",
  },
  {
    q: "Can I export reports from my dashboard?",
    a: "Yes. Choose Export on the dashboard, pick the last 7, 30 or 90 days or any custom date range up to a year, and download a CSV that opens in Excel or Google Sheets. It lists, for each day, new conversations, messages received and sent, AI replies and new contacts, with totals at the bottom.",
  },
  {
    q: "How do you keep my account secure?",
    a: "Turn on two-factor sign-in under Settings → Profile. After your password, HopeChat asks for a 6-digit code from an authenticator app such as Google Authenticator, Microsoft Authenticator or Authy, so a stolen password alone can't open your account. HopeChat also limits repeated attempts on sign-in and on sending, payment and other sensitive actions to stop abuse.",
  },
  {
    q: "What activity does HopeChat track, and how long is data kept?",
    a: "We keep a privacy-first activity trail of events inside your workspace — logins, contact and pipeline changes, broadcasts, automation runs, and settings updates — so you can audit what happened and who did it. Workspaces also include configurable automatic inactivity logout timeouts to prevent unauthorized access on unattended office computers. Your team never sees visitor IP addresses or location; IPs are captured only for security and automatically truncated to their network prefix after 90 days. New tenants are asked to accept the Terms of Service and Privacy Policy before using the platform, and your consent records are kept intact for audit purposes. Full details are in the Privacy Policy.",
  },
];
