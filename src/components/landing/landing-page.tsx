"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { RoiCalculator } from "@/components/landing/roi-calculator";
import { InteractivePlayground } from "@/components/landing/interactive-playground";
import { FAQS } from "@/components/landing/faq-data";
import {
  Bell,
  MessageSquare,
  Zap,
  Menu,
  X,
  Bot,
  BarChart3,
  Globe,
  Users,
  Workflow,
  Radio,
  Mail,
  Webhook,
  Target,
  Brain,
  Cpu,
  Layers,
  Smartphone,
  Timer,
  MessageSquareText,
  Check,
  Sparkles,
  Phone,
  FolderTree,
  Route,
  CalendarCheck,
  Database,
  ShoppingCart,
  Download,
  CheckCircle2,
  TrendingUp,
  ShieldCheck,
  GraduationCap,
  Calculator,
  ChevronDown,
  HelpCircle,
  Lock,
  Headphones,
  Plus,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

import { cn } from "@/lib/utils";
import { archivo } from "@/components/landing/fonts";

const DOCS_URL = "https://docs.hopechat.net";

/** Monthly UGX price string ("100,000") → rounded daily figure ("3,300"). */
function perDay(monthly: string): string {
  const n = Number(monthly.replace(/,/g, ""));
  return (Math.round(n / 30 / 100) * 100).toLocaleString("en-US");
}

const NAV_SECTIONS = ["features", "demo-playground", "pricing", "faq"];

// Public sales line, also listed in the footer and on /request-demo.
const WHATSAPP_NUMBER = "256763149276";
const WHATSAPP_CHAT_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hi HopeChat, I'd like to learn more.")}`;

interface FeatureCategory {
  id: string;
  label: string;
  shortLabel: string;
  count: number;
  icon: React.ComponentType<{ className?: string }>;
  tag: string;
  desc: string;
}

const FEATURE_CATEGORIES: FeatureCategory[] = [
  {
    id: "sales_ai",
    label: "AI & Inbound",
    shortLabel: "AI Chat",
    count: 5,
    icon: Bot,
    tag: "Inbound AI",
    desc: "WhatsApp coexistence, multimodal voice/image AI, custom knowledge training, real-time action alerts, and shared team inbox.",
  },
  {
    id: "broadcasts",
    label: "Broadcasts & Follow-ups",
    shortLabel: "Campaigns",
    count: 3,
    icon: Radio,
    tag: "Outbound",
    desc: "Scale WhatsApp blasts, multi-channel SMS gateway, and automated follow-ups that nurture leads.",
  },
  {
    id: "automation",
    label: "Flows & CRM",
    shortLabel: "Flows & CRM",
    count: 4,
    icon: Workflow,
    tag: "Operations",
    desc: "Visual drag-and-drop bot builder, sales pipeline Kanban, privacy audit trail, and standalone desktop/mobile PWA.",
  },
  {
    id: "education",
    label: "Quizzes & Tests",
    shortLabel: "Quizzes",
    count: 2,
    icon: GraduationCap,
    tag: "Assessment",
    desc: "Interactive WhatsApp practice drills, timed tests, and smart candidate screening with routing.",
  },
];

export function LandingPage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [selectedFeatureCategory, setSelectedFeatureCategory] = useState<string>("sales_ai");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [scrolled, setScrolled] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);

  // Header elevation + mobile sticky CTA visibility.
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
      setPastHero(window.scrollY > 640);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Highlight the nav link for the section currently in view.
  useEffect(() => {
    const els = NAV_SECTIONS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveSection(visible.target.id);
      },
      { rootMargin: "-40% 0px -55% 0px", threshold: [0, 0.25, 0.5] },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Close the mobile menu with Escape.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const navLinkClass = (id: string) =>
    cn(
      "relative rounded transition-colors duration-200 hover:text-hc-ink",
      focusRing,
      activeSection === id && "text-hc-ink after:absolute after:-bottom-[22px] after:left-0 after:right-0 after:h-[3px] after:rounded-full after:bg-hc-sun",
    );

  const features = [
    {
      category: "sales_ai",
      icon: Smartphone,
      title: "WhatsApp Coexistence",
      desc: "Use your existing phone number with zero downtime. Keep phone app chats intact while HopeChat handles background automation.",
      points: ["Same number, no migration downtime", "Existing chats & contacts stay intact", "Use phone app and platform together", "Official Meta-approved coexistence"],
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500/10 border-emerald-500/25",
      reverse: false,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center gap-3 pb-3 border-b border-border">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-border text-xs font-bold text-foreground">
              <Smartphone className="size-3.5 text-emerald-600" /> Phone App
            </div>
            <span className="text-muted-foreground text-xs font-bold">+</span>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs font-bold text-emerald-700">
              <Zap className="size-3.5" /> HopeChat Web
            </div>
          </div>
          <div className="space-y-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50">
              <div className="size-6 rounded-lg bg-emerald-500/15 text-emerald-700 flex items-center justify-center text-[10px] font-bold">WA</div>
              <span className="text-foreground font-semibold">Nalukenge Kate</span> — replied via phone app
            </div>
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
              <div className="size-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">HC</div>
              <span className="text-foreground font-semibold">Ochieng Kevin</span> — auto-replied by HopeChat AI
            </div>
          </div>
        </div>
      ),
    },
    {
      category: "broadcasts",
      icon: Radio,
      title: "WhatsApp Broadcasts at Scale",
      desc: "Send broadcast campaigns to thousands of contacts on the official WhatsApp API — none of the ban risk of unofficial bulk senders.",
      points: ["Official API — no unofficial-tool bans", "Create templates in HopeChat and send them to Meta for approval, with live checks and a preview", "Audience segmentation & targeting", "Real-time delivery & read analytics"],
      color: "text-rose-500 dark:text-rose-400",
      bg: "bg-rose-500/10 border-rose-500/25",
      reverse: true,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3.5 shadow-xs">
          <div className="flex justify-between items-center border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <div className="size-2 rounded-full bg-rose-500 animate-pulse" />
              <span className="text-xs font-bold text-foreground">Spring Promo Blast</span>
            </div>
            <span className="text-[10px] text-emerald-600 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">Delivered</span>
          </div>
          {[
            { label: "Target Audience", value: "12,450" },
            { label: "Delivered", value: "12,201 (98%)", cls: "text-emerald-600 font-semibold" },
            { label: "Read", value: "9,756 (80%)", cls: "text-emerald-600 font-semibold" },
            { label: "Replies", value: "1,892 (19%)", cls: "text-rose-600 font-bold" },
          ].map((r, i) => (
            <div key={i} className="flex justify-between text-xs">
              <span className="text-muted-foreground">{r.label}</span>
              <span className={cn("font-bold", r.cls || "text-foreground")}>{r.value}</span>
            </div>
          ))}
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full w-[80%] bg-gradient-to-r from-rose-500 to-pink-500 rounded-full" />
          </div>
        </div>
      ),
    },
    {
      category: "broadcasts",
      icon: MessageSquareText,
      title: "Bulk SMS Broadcasts",
      desc: "Reach customers who aren't on WhatsApp with affordable bulk SMS campaigns from the same dashboard — no separate tools needed.",
      points: ["Bulk SMS to thousands of recipients", "Audience segmentation & targeting", "Pay per message with credit pricing", "Delivery tracking with one-tap retry"],
      color: "text-sky-500 dark:text-sky-400",
      bg: "bg-sky-500/10 border-sky-500/25",
      reverse: false,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3.5 shadow-xs">
          <div className="flex justify-between items-center border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <div className="size-2 rounded-full bg-sky-500 animate-pulse" />
              <span className="text-xs font-bold text-foreground">SMS Campaign #104</span>
            </div>
            <span className="text-[10px] text-sky-600 font-bold bg-sky-500/10 px-2 py-0.5 rounded-full border border-sky-500/20">Completed</span>
          </div>
          {[
            { label: "Recipients", value: "8,320" },
            { label: "Delivered", value: "8,014 (96.3%)", cls: "text-emerald-600 font-semibold" },
            { label: "Failed (Invalid)", value: "306", cls: "text-rose-500 font-semibold" },
            { label: "Auto-Retried", value: "306 (Done)", cls: "text-sky-600 font-bold" },
          ].map((r, i) => (
            <div key={i} className="flex justify-between text-xs">
              <span className="text-muted-foreground">{r.label}</span>
              <span className={cn("font-bold", r.cls || "text-foreground")}>{r.value}</span>
            </div>
          ))}
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full w-[96%] bg-gradient-to-r from-sky-500 to-blue-500 rounded-full" />
          </div>
        </div>
      ),
    },
    {
      category: "automation",
      icon: Workflow,
      title: "Visual No-Code Flow Builder",
      desc: "Drag-and-drop builder to qualify leads, auto-reply, and route inquiries without writing code.",
      points: ["Visual drag-and-drop flow builder", "Ready-made starters: welcome, hours & location, complaints, tests", "AI answers trained on your business — try it in a test chat before customers do", "Seamless handoff to a human agent"],
      color: "text-violet-500 dark:text-violet-400",
      bg: "bg-violet-500/10 border-violet-500/25",
      reverse: true,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="text-xs font-bold text-foreground flex items-center gap-2 border-b border-border pb-2.5">
            <Workflow className="size-4 text-violet-500" />
            <span>Flow: Lead Qualification & Booking</span>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-xs p-2 rounded-xl bg-violet-500/5 border border-violet-500/20">
              <span className="size-5 rounded-md bg-violet-500 text-white flex items-center justify-center text-[10px] font-bold">1</span>
              <span className="text-foreground font-semibold">Incoming WhatsApp Keyword Match</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs p-2 rounded-xl bg-slate-50 border border-border">
              <span className="size-5 rounded-md bg-slate-300 text-slate-800 flex items-center justify-center text-[10px] font-bold">2</span>
              <span className="text-muted-foreground">AI classifies intent and presents options</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs p-2 rounded-xl bg-slate-50 border border-border">
              <span className="size-5 rounded-md bg-slate-300 text-slate-800 flex items-center justify-center text-[10px] font-bold">3</span>
              <span className="text-muted-foreground">Auto-updates deal in Pipeline + notifies rep</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      category: "education",
      icon: FolderTree,
      title: "Tests & Practice Drills",
      desc: "Build practice drills or timed tests in minutes: type questions, paste them from Word, or upload a past paper and let AI pull the questions out. Students answer on WhatsApp, one question at a time, with automatic scoring.",
      points: [
        "Upload a past paper (PDF or photo): AI extracts the questions, answers and explanations for you to check",
        "Paste many questions at once from Word or WhatsApp, or import a CSV with answers and explanations",
        "Practice mode shows right/wrong and a short explanation after each answer",
        "Timed test mode enforces a deadline and reports time used",
        "Preview every question exactly as students see it on WhatsApp",
        "AI assistant offers tests on demand with Start / Not Now confirmation"
      ],
      color: "text-amber-500 dark:text-amber-400",
      bg: "bg-amber-500/10 border-amber-500/25",
      reverse: false,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex justify-between items-center border-b border-border pb-2.5">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <FolderTree className="size-4 text-amber-500" /> Bio Assessment #4
            </span>
            <span className="text-[10px] text-amber-700 font-bold bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">Interactive</span>
          </div>
          <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-3 text-xs text-foreground space-y-1">
            <p className="font-extrabold text-[10px] uppercase text-amber-600">Question 1 of 5</p>
            <p className="text-foreground font-semibold">Which organelle produces cellular energy?</p>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="p-2 rounded-xl border border-border flex items-center justify-between text-muted-foreground">
              <span>A. Nucleus</span>
              <span className="text-[10px]">0 pts</span>
            </div>
            <div className="p-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 flex items-center justify-between text-emerald-800 font-bold">
              <span>B. Mitochondria</span>
              <span className="text-[10px] font-extrabold bg-emerald-500 text-white px-1.5 py-0.5 rounded">+10 pts ✓</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      category: "education",
      icon: Route,
      title: "Smart Screening & Insights",
      desc: "Students send one word, pick their class and subject, and go straight into the right test. A class-by-subject grid shows which tests you have and which are missing. Results show which subjects and questions need attention.",
      points: [
        "Class → subject screening routes every student to the matching test",
        "One switch sets the start keyword, plus a link to share with students",
        "Flexible answering: students can tap interactive buttons or type A, B, 1, 2, or answer text directly",
        "Idle sessions close automatically so they never block the next student",
        "Timed exams can be attempted only once per phone number",
        "Every completed test attempt costs one credit — billable only when a student finishes"
      ],
      color: "text-teal-500 dark:text-teal-400",
      bg: "bg-teal-500/10 border-teal-500/25",
      reverse: true,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex justify-between items-center border-b border-border pb-2.5">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Route className="size-4 text-teal-600" /> Candidate Screening
            </span>
            <span className="text-[10px] text-teal-700 font-bold bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 rounded-full">Automated</span>
          </div>
          <div className="space-y-2 text-xs">
            {[
              { q: "Target Class?", a: "Class 8" },
              { q: "Subject Track?", a: "Science & Tech" },
            ].map((row, i) => (
              <div key={i} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-border">
                <span className="font-semibold text-foreground">{row.q}</span>
                <span className="px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-800 font-extrabold text-[11px]">{row.a}</span>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-teal-500/10 border border-teal-500/20 px-3 py-2 text-[11px] text-foreground">
            <span className="font-bold text-teal-700">Auto Route:</span> Class 8 + Science → Science Paper 2
          </div>
        </div>
      ),
    },
    {
      category: "sales_ai",
      icon: Users,
      title: "Shared Team Inbox",
      desc: "One WhatsApp number for your entire team with multi-agent routing, collision detection, custom tags, internal notes, and per-member access controls.",
      points: ["Smart routing to the right agent", "Tags, notes, and full chat history", "Assign and collaborate on chats", "Ctrl + K to jump to any contact, chat or page"],
      color: "text-blue-500 dark:text-blue-400",
      bg: "bg-blue-500/10 border-blue-500/25",
      reverse: false,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="text-xs font-bold text-foreground border-b border-border pb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-2"><Users className="size-4 text-blue-500" /> Team Reps Online</span>
            <span className="text-[10px] font-bold text-blue-600 bg-blue-500/10 px-2 py-0.5 rounded-full">3 Agents</span>
          </div>
          {[
            { name: "Sarah Akello", role: "Key Accounts", chats: "8", color: "bg-emerald-500" },
            { name: "David Ochieng", role: "Technical Support", chats: "12", color: "bg-sky-500" },
            { name: "HopeChat AI", role: "AI Virtual Rep", chats: "45", color: "bg-violet-600" },
          ].map((a, i) => (
            <div key={i} className="flex items-center justify-between p-1.5 rounded-xl hover:bg-slate-50 transition-colors">
              <div className="flex items-center gap-2.5">
                <div className={cn("size-7 rounded-lg text-white flex items-center justify-center text-[10px] font-bold", a.color)}>{a.name[0]}</div>
                <div>
                  <div className="text-xs font-bold text-foreground">{a.name}</div>
                  <div className="text-[10px] text-muted-foreground">{a.role}</div>
                </div>
              </div>
              <span className="text-xs font-bold text-foreground bg-slate-100 px-2 py-0.5 rounded-md">{a.chats} chats</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      category: "sales_ai",
      icon: Bot,
      title: "Smart Human Handoff",
      desc: "Your AI knows when it's out of its depth. Off by default, it's there when you need it: it escalates hard conversations — or any message that contains words you choose — flags them for your team, and can pause itself until a person steps in.",
      points: [
        "Custom trigger words like \"refund\" or \"speak to a person\"",
        "Escalated chats tagged \"Needs human\" and surfaced first",
        "Auto-pause the AI so it never talks over your agent",
        "Take over, resolve, or hand back to the AI in one click"
      ],
      color: "text-rose-500 dark:text-rose-400",
      bg: "bg-rose-500/10 border-rose-500/25",
      reverse: true,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex justify-between items-center border-b border-border pb-2.5">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Bot className="size-4 text-rose-500" /> Escalation Event
            </span>
            <span className="text-[10px] text-rose-700 font-extrabold bg-rose-500/15 border border-rose-500/25 px-2 py-0.5 rounded-full">Needs human</span>
          </div>
          <div className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 text-xs text-foreground font-medium">
            &ldquo;I need to speak to an account manager regarding an invoice refund.&rdquo;
          </div>
          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-[11px] text-muted-foreground">AI paused · agent notified</span>
            <button className="px-3 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold shadow-xs">Take Over</button>
          </div>
        </div>
      ),
    },
    {
      category: "sales_ai",
      icon: Globe,
      title: "Ads That Open WhatsApp",
      desc: "Run Facebook, Instagram or website ads with a WhatsApp button. Every lead lands in your shared inbox and gets an instant automated first reply.",
      points: ["Works with Facebook & Instagram \"Send WhatsApp message\" ads", "Website & landing-page WhatsApp buttons", "Instant automated first reply", "Every lead lands in your shared inbox"],
      color: "text-fuchsia-500 dark:text-fuchsia-400",
      bg: "bg-fuchsia-500/10 border-fuchsia-500/25",
      reverse: false,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-border pb-2.5 text-xs font-bold text-foreground">
            <span className="flex items-center gap-2"><Globe className="size-4 text-fuchsia-500" /> Meta Ad → Chat Flow</span>
            <span className="text-[10px] text-fuchsia-600 font-bold bg-fuchsia-500/10 px-2 py-0.5 rounded-full">Live Campaign</span>
          </div>
          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-border text-foreground font-semibold flex items-center gap-2">
              <MessageSquare className="size-3.5 text-fuchsia-500" />
              <span>Instagram Ad: &ldquo;50% Off First Month&rdquo;</span>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 font-semibold flex items-center gap-2">
              <Zap className="size-3.5 text-emerald-600" />
              <span>Instant automated reply with your offer</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      category: "sales_ai",
      icon: Bell,
      title: "Smart Action Alerts & Notifications",
      desc: "Stay ahead of what matters most with an instant notification center in your header. Get real-time alerts for human agent takeovers, WhatsApp disconnection, unread messages, low credits, and expiring subscriptions.",
      points: [
        "Live alerts for urgent customer handoffs & unread conversations",
        "Instant warning if your WhatsApp Cloud API channel disconnects",
        "Low balance & credit depletion alerts before replies pause",
        "Upcoming subscription expiry and grace period renewal notices",
        "One-tap navigation directly to the chat thread or settings page"
      ],
      color: "text-amber-500 dark:text-amber-400",
      bg: "bg-amber-500/10 border-amber-500/25",
      reverse: true,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-border pb-2.5 text-xs font-bold text-foreground">
            <span className="flex items-center gap-2"><Bell className="size-4 text-amber-500" /> Action Notifications</span>
            <span className="text-[10px] text-rose-600 font-bold bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/20">2 Actions Needed</span>
          </div>
          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-foreground font-semibold flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="size-2 rounded-full bg-rose-500 animate-pulse" />
                <span>Human Takeover: Nalukenge K.</span>
              </div>
              <span className="text-[10px] font-extrabold text-rose-600">Take Over &rarr;</span>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-foreground font-semibold flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="size-2 rounded-full bg-amber-500" />
                <span>Plan expires in 3 days</span>
              </div>
              <span className="text-[10px] font-extrabold text-amber-600">Renew &rarr;</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      category: "automation",
      icon: CalendarCheck,
      title: "Appointment Bookings",
      desc: "Connect Cal.com and turn your availability into bookable links you can share over WhatsApp. Book, sync, set your weekly hours, and track every appointment right from your dashboard.",
      points: [
        "Toggle which event types are bookable at any time",
        "Book an appointment on a customer's behalf with a picker of live slots",
        "Set weekly availability and time zone — slots update on your booking links instantly",
        "Sync pulls your bookings from Cal.com so nothing is ever missed",
        "Appointments land on the Bookings page with attendee, event, and time",
        "Reschedules and cancellations update in place via webhook"
      ],
      color: "text-cyan-500 dark:text-cyan-400",
      bg: "bg-cyan-500/10 border-cyan-500/25",
      reverse: true,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex justify-between items-center border-b border-border pb-2.5">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <CalendarCheck className="size-4 text-cyan-600" /> Upcoming Bookings
            </span>
            <span className="text-[10px] text-cyan-700 font-bold bg-cyan-500/10 border border-cyan-500/20 px-2 py-0.5 rounded-full">Cal.com Sync</span>
          </div>
          {[
            { name: "Amina Nakato", event: "Consultation — 30 min", time: "Today 3:00 PM" },
            { name: "Brian Okello", event: "Product Demo — 30 min", time: "Tomorrow 10:30 AM" },
          ].map((b, i) => (
            <div key={i} className="flex items-center gap-2.5 text-xs p-2 rounded-xl bg-slate-50 border border-border">
              <div className="size-7 rounded-lg bg-cyan-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0">{b.name[0]}</div>
              <div className="min-w-0">
                <div className="font-bold text-foreground truncate">{b.name} · {b.event}</div>
                <div className="text-muted-foreground text-[11px]">{b.time}</div>
              </div>
            </div>
          ))}
        </div>
      ),
    },
    {
      category: "broadcasts",
      icon: Timer,
      title: "Automated Follow-ups",
      desc: "Build Day 1, Day 3, Day 7 follow-ups with automations: wait steps, tags and conditions revive cold leads without anyone lifting a finger.",
      points: ["Multi-step messages spaced out with wait steps", "Start on a keyword, a tag, or a new contact", "Conditions on tags and fields skip people who already bought", "Hand hot leads to your team automatically"],
      color: "text-indigo-500 dark:text-indigo-400",
      bg: "bg-indigo-500/10 border-indigo-500/25",
      reverse: false,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="text-xs font-bold text-foreground border-b border-border pb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-2"><Timer className="size-4 text-indigo-500" /> Follow-up: New Lead</span>
            <span className="text-[10px] font-bold text-indigo-600 bg-indigo-500/10 px-2 py-0.5 rounded-full">Active</span>
          </div>
          {[
            { day: "Day 1", msg: "Welcome! Here is your catalog...", status: "Delivered" },
            { day: "Day 3", msg: "Following up — any questions on pricing?", status: "Pending" },
            { day: "Day 7", msg: "Special 10% coupon just for you 🎉", status: "Scheduled" },
          ].map((d, i) => (
            <div key={i} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-border text-xs">
              <span className="font-bold text-indigo-600 w-12">{d.day}</span>
              <span className="text-muted-foreground truncate flex-1 mx-2">{d.msg}</span>
              <span className="text-[10px] font-semibold text-foreground bg-white px-2 py-0.5 rounded border border-border">{d.status}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      category: "automation",
      icon: BarChart3,
      title: "Activity Trail, Security & Reports",
      desc: "See every login, settings change, and automation run across your workspace — so nothing happens invisibly. Protect accounts with two-factor sign-in, and export your numbers whenever you need them.",
      points: [
        "Full audit of logins, contacts, pipelines, broadcasts, and automations",
        "Tenant teams see activity events — never visitor IP addresses or location",
        "Configurable inactivity auto-logout timeouts to safeguard unattended desks and live chats",
        "IPs are kept for security only and automatically truncated to their network prefix after 90 days",
        "Consent first: every new tenant accepts the Terms & Privacy Policy before using the app",
        "Two-factor sign-in with any authenticator app, plus rate limits that block login and API abuse",
        "Export daily conversations, messages, AI replies and new contacts for any date range as CSV"
      ],
      color: "text-emerald-500 dark:text-emerald-400",
      bg: "bg-emerald-500/10 border-emerald-500/25",
      reverse: true,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex justify-between items-center border-b border-border pb-2.5">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <BarChart3 className="size-4 text-emerald-600" /> Activity Audit Trail
            </span>
            <span className="text-[10px] text-emerald-700 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full">Privacy First</span>
          </div>
          {[
            { ev: "User Login", who: "Admin · Kampala Office", when: "2m ago" },
            { ev: "Broadcast Dispatched", who: "Sales · 1,240 recipients", when: "1h ago" },
            { ev: "Automation Rule Updated", who: "Ops · Lead Qualifier", when: "3h ago" },
          ].map((a, i) => (
            <div key={i} className="flex items-center justify-between text-xs p-1.5 rounded-xl hover:bg-slate-50">
              <span className="font-bold text-foreground">{a.ev}</span>
              <span className="text-muted-foreground text-[11px] truncate max-w-[140px]">{a.who}</span>
              <span className="text-[11px] font-bold text-emerald-600">{a.when}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      category: "automation",
      icon: Smartphone,
      title: "Installable Mobile & Desktop App",
      desc: "Install HopeChat on any phone or desktop and it opens in its own window — no browser tabs, no address bar, straight to your inbox.",
      points: [
        "One-tap install from Chrome, Edge, or the iOS share sheet",
        "Launches full-screen from your home screen or desktop",
        "Thumb-friendly bottom tabs with a live unread count on phones",
        "Push alerts on your phone when a customer needs you",
        "Updates ship instantly — no app store review, no waiting"
      ],
      color: "text-purple-500 dark:text-purple-400",
      bg: "bg-purple-500/10 border-purple-500/25",
      reverse: false,
      mock: (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <span className="text-xs font-bold text-foreground">Progressive Web App (PWA)</span>
            <span className="text-[10px] text-purple-700 font-bold bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded-full">Installed</span>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-purple-500/20 bg-purple-500/5 p-3">
            <div className="size-10 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <MessageSquare className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-foreground truncate">HopeChat Workspace</div>
              <div className="text-[10px] text-muted-foreground">Native Window · Fast Cache</div>
            </div>
            <Download className="size-4 text-purple-600 shrink-0 ml-auto" />
          </div>
        </div>
      ),
    },
  ];

  const displayedFeatures = features.filter((f) => f.category === selectedFeatureCategory);

  const plans = [
    {
      name: "Bronze",
      tagline: "For solo sellers getting started",
      priceMonthly: "100,000",
      priceAnnual: "90,000", // 10% annual discount
      annualTotal: "1,080,000",
      annualSavings: "120,000",
      credits: "1,500 credits / month",
      features: ["AI assistant & shared inbox", "WhatsApp coexistence", "1 team seat", "Sales pipeline & tags"],
      popular: false,
    },
    {
      name: "Silver",
      tagline: "For growing teams running campaigns",
      priceMonthly: "180,000",
      priceAnnual: "162,000", // 10% annual discount
      annualTotal: "1,944,000",
      annualSavings: "216,000",
      credits: "5,000 credits / month",
      features: ["Everything in Bronze", "WhatsApp + SMS broadcasts", "Visual flow builder", "3 team seats"],
      popular: true,
    },
    {
      name: "Gold",
      tagline: "For high-volume operators",
      priceMonthly: "450,000",
      priceAnnual: "405,000", // 10% annual discount
      annualTotal: "4,860,000",
      annualSavings: "540,000",
      credits: "High-volume credits / month",
      features: ["Everything in Silver", "Multimodal AI", "Larger contact limits", "10 team seats"],
      popular: false,
    },
  ];

  const faqs = FAQS;


  return (
    <MotionConfig reducedMotion="user">
    <div className={`${archivo.variable} landing-light flex min-h-screen flex-col bg-white text-hc-ink antialiased selection:bg-hc-sun/40`}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-hc-sun focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-hc-ink"
      >
        Skip to content
      </a>

      {/* ─── HEADER ─── */}
      <header
        className={cn(
          "sticky top-0 z-50 w-full border-b transition-[background-color,border-color] duration-300",
          scrolled ? "border-hc-line bg-white/95 backdrop-blur-md" : "border-transparent bg-white",
        )}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-10">
            <Link href="/" className={cn("flex items-center gap-2.5 rounded-lg", focusRing)}>
              <LogoMark />
              <span className="flex items-center gap-2">
                <span className="hc-display text-[1.6rem] leading-none text-hc-ink">HopeChat</span>
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md bg-hc-sage px-2 py-0.5 text-[11px] font-semibold text-hc-leaf">
                  <span className="size-1.5 rounded-full bg-hc-leaf" />
                  v2.0 AI Hub
                </span>
              </span>
            </Link>
            <nav aria-label="Main" className="hidden md:flex items-center gap-7 text-[15px] font-medium text-hc-ink/75">
              <Link href="#features" className={navLinkClass("features")} aria-current={activeSection === "features" ? "true" : undefined}>
                Features
              </Link>
              <Link href="#demo-playground" className={navLinkClass("demo-playground")} aria-current={activeSection === "demo-playground" ? "true" : undefined}>
                Demo
              </Link>
              <Link href="#pricing" className={navLinkClass("pricing")} aria-current={activeSection === "pricing" ? "true" : undefined}>
                Pricing
              </Link>

              {/* Grouped Resources Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger className={cn("flex items-center gap-1 rounded hover:text-hc-ink cursor-pointer", focusRing)}>
                  <span>Resources</span>
                  <ChevronDown className="size-3.5 opacity-70" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" sideOffset={10} className={`${archivo.variable} landing-light w-72 p-2 bg-white border border-hc-line rounded-2xl shadow-[0_18px_40px_-18px_rgba(15,77,58,0.35)] z-50`}>
                  <div className="px-2.5 pt-1 pb-1.5 text-xs font-semibold text-muted-foreground">
                    Interactive Tools
                  </div>
                  <DropdownMenuItem
                    render={<Link href="#roi-calculator" className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-semibold hover:bg-hc-sage cursor-pointer" />}
                  >
                    <Calculator className="size-4 text-hc-leaf" />
                    <div>
                      <div className="text-hc-ink">ROI Calculator</div>
                      <div className="text-xs text-muted-foreground font-normal">Live hours & revenue model</div>
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    render={<Link href="#integrations" className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-semibold hover:bg-hc-sage cursor-pointer" />}
                  >
                    <Layers className="size-4 text-hc-leaf" />
                    <div>
                      <div className="text-hc-ink">Integrations</div>
                      <div className="text-xs text-muted-foreground font-normal">Sheets, Cal.com & APIs</div>
                    </div>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="my-1.5 bg-hc-line" />

                  <div className="px-2.5 pt-1 pb-1.5 text-xs font-semibold text-muted-foreground">
                    Solutions & Help
                  </div>
                  <DropdownMenuItem
                    render={<Link href="#how-it-works" className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-semibold hover:bg-hc-sage cursor-pointer" />}
                  >
                    <Workflow className="size-4 text-hc-leaf" />
                    <div>
                      <div className="text-hc-ink">How It Works</div>
                      <div className="text-xs text-muted-foreground font-normal">3-step setup walkthrough</div>
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    render={<Link href="#setup-service" className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-semibold hover:bg-hc-sage cursor-pointer" />}
                  >
                    <Sparkles className="size-4 text-hc-leaf" />
                    <div>
                      <div className="text-hc-ink">Setup Service</div>
                      <div className="text-xs text-muted-foreground font-normal">White-glove team migration</div>
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    render={<Link href="#faq" className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-semibold hover:bg-hc-sage cursor-pointer" />}
                  >
                    <HelpCircle className="size-4 text-hc-leaf" />
                    <div>
                      <div className="text-hc-ink">FAQ</div>
                      <div className="text-xs text-muted-foreground font-normal">Common questions & answers</div>
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <a href={DOCS_URL} target="_blank" rel="noopener noreferrer" className={cn("rounded hover:text-hc-ink", focusRing)}>
                Docs
              </a>
            </nav>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/login" className={cn("hidden sm:inline-flex h-10 items-center rounded-full px-4 text-[15px] font-semibold text-hc-ink/80 hover:text-hc-ink hover:bg-hc-sage", focusRing)}>
              Log In
            </Link>
            <Link href="/signup" className={cn(btnLeaf, "h-10 px-5 text-sm")}>
              Start Free Trial
            </Link>
            <button onClick={() => setMobileOpen(!mobileOpen)} className={cn("md:hidden flex size-10 items-center justify-center rounded-full border border-hc-line text-hc-ink", focusRing)} aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen} aria-controls="mobile-menu">
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {mobileOpen && (
          <motion.div id="mobile-menu" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="md:hidden border-b border-hc-line bg-white px-4 py-5 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="space-y-0.5">
              <div className="px-3 pb-1 text-xs font-semibold text-muted-foreground">Product</div>
              <Link href="#features" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 text-base font-semibold text-hc-ink rounded-xl hover:bg-hc-sage">
                Features
              </Link>
              <Link href="#demo-playground" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 text-base font-semibold text-hc-ink rounded-xl hover:bg-hc-sage">
                Demo
              </Link>
              <Link href="#pricing" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 text-base font-semibold text-hc-ink rounded-xl hover:bg-hc-sage">
                Pricing
              </Link>
            </div>

            <div className="pt-3 border-t border-hc-line space-y-0.5">
              <div className="px-3 pb-1 text-xs font-semibold text-muted-foreground">Tools & Solutions</div>
              <Link href="#roi-calculator" onClick={() => setMobileOpen(false)} className="block px-3 py-2 text-[15px] font-medium text-hc-ink/80 rounded-xl hover:bg-hc-sage">
                ROI Calculator
              </Link>
              <Link href="#integrations" onClick={() => setMobileOpen(false)} className="block px-3 py-2 text-[15px] font-medium text-hc-ink/80 rounded-xl hover:bg-hc-sage">
                Integrations
              </Link>
              <Link href="#how-it-works" onClick={() => setMobileOpen(false)} className="block px-3 py-2 text-[15px] font-medium text-hc-ink/80 rounded-xl hover:bg-hc-sage">
                How It Works
              </Link>
              <Link href="#setup-service" onClick={() => setMobileOpen(false)} className="block px-3 py-2 text-[15px] font-medium text-hc-ink/80 rounded-xl hover:bg-hc-sage">
                Setup Service
              </Link>
              <Link href="#faq" onClick={() => setMobileOpen(false)} className="block px-3 py-2 text-[15px] font-medium text-hc-ink/80 rounded-xl hover:bg-hc-sage">
                FAQ
              </Link>
              <a href={DOCS_URL} target="_blank" rel="noopener noreferrer" onClick={() => setMobileOpen(false)} className="block px-3 py-2 text-[15px] font-medium text-hc-ink/80 rounded-xl hover:bg-hc-sage">
                Documentation
              </a>
            </div>

            <div className="pt-4 border-t border-hc-line flex flex-col gap-2">
              <Link href="/login" onClick={() => setMobileOpen(false)} className={cn(btnOutline, "h-11 w-full")}>
                Log In
              </Link>
              <Link href="/signup" onClick={() => setMobileOpen(false)} className={cn(btnLeaf, "h-11 w-full")}>
                Start Free Trial
              </Link>
            </div>
          </motion.div>
        )}
      </header>

      <main id="main" className="flex-1">

        {/* ─── HERO: the painted wall ─── */}
        <section className="relative bg-hc-wall text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-14 sm:pt-16 lg:pt-20 lg:pb-24">
            <div className="grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-14 items-center">

              {/* Left Column */}
              <div className="space-y-7">
                <motion.p
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 px-3.5 py-1.5 text-sm font-medium text-white/90"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.4 }}
                >
                  <ShieldCheck className="h-4 w-4 text-hc-sun shrink-0" />
                  <span>Official Meta WhatsApp Business Solution</span>
                </motion.p>

                <h1 className="hc-display text-[3.25rem] leading-[0.92] sm:text-7xl lg:text-[5.6rem] xl:text-[6.25rem]">
                  {["More Leads.", "Faster Follow-Up.", "More Revenue."].map((line, i) => (
                    <motion.span
                      key={line}
                      className="block"
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.55, ease: "easeOut", delay: 0.1 + i * 0.12 }}
                    >
                      {line}
                      {i < 2 ? " " : ""}
                    </motion.span>
                  ))}
                </h1>

                <p className="max-w-[34rem] text-lg sm:text-xl leading-relaxed text-white/80">
                  HopeChat replies instantly, follows up automatically, and closes sales right inside WhatsApp — so no lead ever goes cold.
                </p>

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <Link href="/signup" className={cn(btnSun, "h-13 px-8 text-base w-full sm:w-auto")}>
                    Start Free Trial
                  </Link>
                  <Link href="/request-demo" className={cn(btnOnWall, "h-13 px-8 text-base w-full sm:w-auto")}>
                    Book a Demo
                  </Link>
                </div>

                <p className="flex items-center gap-2 text-sm text-white/70">
                  <CheckCircle2 className="size-4 text-hc-sun shrink-0" />
                  No credit card required · 14-day trial · Setup in minutes
                </p>
              </div>

              {/* Right Column — the shop counter: a live chat */}
              <div className="relative w-full">
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 2.4, duration: 0.4 }}
                  className="hidden sm:flex absolute -top-5 left-6 z-20 items-center gap-2 rounded-full bg-hc-sun px-4 py-2 text-hc-ink shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)]"
                >
                  <span className="text-sm font-bold">
                    ⚡ Replies in seconds, 24/7
                  </span>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 2.6, duration: 0.4 }}
                  className="hidden sm:flex absolute -bottom-5 right-6 z-20 items-center gap-2 rounded-full bg-white px-4 py-2 text-hc-ink shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)]"
                >
                  <TrendingUp className="size-4 text-hc-leaf" />
                  <span className="text-sm font-bold">
                    Every lead followed up automatically
                  </span>
                </motion.div>

                {/* Main WhatsApp Window Container */}
                <div className="rounded-[28px] bg-white text-hc-ink overflow-hidden ring-1 ring-black/5 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.55)]">
                  <div className="flex">
                    {/* Conversation Sidebar */}
                    <div className="hidden sm:flex w-48 border-r border-hc-line bg-hc-sage/70 flex-col">
                      <div className="p-3 border-b border-hc-line flex items-center justify-between">
                        <span className="font-bold text-xs">Live Chats</span>
                        <div className="flex items-center gap-1 text-[10px] font-bold text-hc-leaf bg-white px-1.5 py-0.5 rounded-full">
                          <span className="size-1.5 rounded-full bg-hc-leaf" />
                          3 Active
                        </div>
                      </div>
                      <div className="flex-1 p-2 space-y-1">
                        {[
                          ["NK", "Nalukenge Kate", "Active", "bg-hc-leaf"],
                          ["OK", "Ochieng Kevin", "Bot", "bg-sky-600"],
                          ["JM", "Jean Mugisha", "", "bg-violet-600"],
                        ].map(([initials, name, tag, colorClass], i) => (
                          <div key={i} className={cn("p-2 rounded-xl flex items-center gap-2", i === 0 ? "bg-white ring-1 ring-hc-leaf/25" : "")}>
                            <div className={cn("size-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0", colorClass)}>{initials}</div>
                            <div className="overflow-hidden flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold truncate">{name}</span>
                                {tag === "Active" && <span className="text-[8px] text-hc-ink font-extrabold bg-hc-sun px-1 rounded-sm shrink-0">LIVE</span>}
                                {tag === "Bot" && <span className="text-[8px] text-sky-800 font-extrabold bg-sky-100 px-1 rounded-sm shrink-0">AI</span>}
                              </div>
                              <p className="text-[10px] text-muted-foreground truncate">WhatsApp Business</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Chat Area */}
                    <div className="flex-1 flex flex-col min-h-[360px] bg-[#f3f1ea]">
                      {/* Chat Header */}
                      <div className="p-3 border-b border-hc-line bg-white flex items-center gap-2.5">
                        <div className="relative">
                          <div className="size-8 rounded-full bg-hc-leaf text-white flex items-center justify-center text-xs font-bold">NK</div>
                          <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-bold">Nalukenge Kate</span>
                            <CheckCircle2 className="size-3 text-hc-leaf" />
                          </div>
                          <p className="text-[10px] text-hc-leaf font-semibold">Online · WhatsApp Verified</p>
                        </div>
                        <span className="text-[10px] font-semibold text-muted-foreground ml-auto bg-hc-sage px-2 py-0.5 rounded-full">AI Agent Engaged</span>
                      </div>

                      {/* Chat Messages — the page's one orchestrated moment */}
                      <div className="flex-1 p-4 space-y-3">
                        <ChatIn delay={0.7}>Hi! Do you offer bulk delivery in Kampala?</ChatIn>
                        <ChatOut delay={1.2}>
                          <p className="leading-snug">Yes! Orders over 500,000 UGX qualify for free delivery today. What items are you interested in?</p>
                          <div className="mt-2 flex gap-1.5 flex-wrap">
                            <span className="rounded-md bg-white/15 ring-1 ring-white/30 px-2 py-0.5 text-[10px] font-bold">Bulk Catalog</span>
                            <span className="rounded-md bg-white/15 ring-1 ring-white/30 px-2 py-0.5 text-[10px] font-bold">Talk to Human</span>
                          </div>
                        </ChatOut>
                        <ChatIn delay={1.7}>Yes please. Connect me with Sarah in sales!</ChatIn>
                        <ChatOut delay={2.1}>Transferred to Sarah! She has your pricing ready.</ChatOut>
                      </div>

                      {/* Input Footer */}
                      <div className="p-3 border-t border-hc-line bg-white">
                        <div className="bg-hc-sage rounded-full px-4 py-2 text-muted-foreground text-[11px] flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <span className="size-1.5 rounded-full bg-hc-leaf animate-pulse" />
                            HopeChat AI is actively listening...
                          </span>
                          <span className="text-[10px] font-bold text-hc-leaf">Encrypted</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Signage strip: the three numbers */}
          <div className="border-t border-white/15 bg-hc-wall-deep">
            <dl className="mx-auto grid max-w-7xl grid-cols-3 divide-x divide-white/15 px-4 sm:px-6 lg:px-8">
              {[
                { value: "98%", label: "Open Rate", sub: "vs 20% on email" },
                { value: "5x", label: "Faster Replies", sub: "Instant AI speed" },
                { value: "24/7", label: "Always On", sub: "Never miss a deal" },
              ].map((s) => (
                <div key={s.label} className="flex flex-col gap-1 py-5 pl-3 first:pl-0 sm:flex-row sm:items-center sm:gap-4 sm:py-7 sm:pl-6 lg:pl-10">
                  <dt className="min-w-0">
                    <span className="block text-sm sm:text-base font-bold text-white">{s.label}</span>
                    <span className="block text-xs sm:text-sm text-white/65">{s.sub}</span>
                  </dt>
                  <dd className="hc-numeral order-first text-[2.6rem] sm:text-6xl text-hc-sun">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ─── TRUST STRIP ─── */}
        <section aria-label="Why businesses trust HopeChat" className="border-b border-hc-line bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-x-8 gap-y-5 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
            {[
              { icon: ShieldCheck, title: "Official WhatsApp API", sub: "Meta Cloud API, no ban-risk workarounds" },
              { icon: Smartphone, title: "Mobile Money & Card", sub: "MTN MoMo, Airtel Money, Visa, Mastercard" },
              { icon: Lock, title: "Encrypted & private", sub: "AES-256 tokens, consent-first data" },
              { icon: Headphones, title: "Local support", sub: "Kampala-based team, setup help included" },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3">
                <item.icon className="mt-0.5 size-5 shrink-0 text-hc-leaf" />
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-hc-ink">{item.title}</p>
                  <p className="text-sm leading-snug text-muted-foreground">{item.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ─── HOW IT WORKS ─── */}
        <section id="how-it-works" className="py-20 lg:py-28 bg-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionHead
              label="Quick Setup"
              title="Live in minutes, not months"
              intro="No developers or complex migration needed. Connect and automate in three simple steps."
            />

            <ol className="mt-14 grid md:grid-cols-3 gap-10 md:gap-8">
              {[
                { step: "01", title: "Connect Your Number", desc: "Link HopeChat in minutes via the official Meta API. No developer required — your existing WhatsApp Business app stays connected.", highlight: "Instant Coexistence" },
                { step: "02", title: "Upload Data & Flows", desc: "Upload your PDFs, price lists, and catalogs. Configure simple trigger rules or let the AI assist your incoming chats.", highlight: "Zero Code Needed" },
                { step: "03", title: "Automate & Scale", desc: "Your inquiries, lead follow-ups, and appointment bookings run 24/7 on autopilot while you close more deals.", highlight: "Runs 24/7" },
              ].map((item) => (
                <li key={item.step} className="relative border-t-2 border-hc-ink pt-6">
                  <span className="hc-numeral block text-7xl text-hc-leaf" aria-hidden="true">{item.step}</span>
                  <h3 className="mt-4 hc-display text-3xl text-hc-ink">{item.title}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground max-w-[34ch]">{item.desc}</p>
                  <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-hc-leaf">
                    <Zap className="size-3.5" />
                    {item.highlight}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ─── AI ASSISTANT ─── */}
        <section className="py-20 lg:py-28 bg-hc-sage">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-[1.15fr_1fr] gap-14 lg:gap-20 items-center">
              <div>
                <SectionLabel icon={Bot}>AI-Powered WhatsApp Agents</SectionLabel>
                <h2 className="mt-4 hc-display text-[2.6rem] sm:text-6xl lg:text-[4.25rem] text-hc-ink">
                  Doesn&apos;t just chat. <br className="hidden sm:block" />
                  It qualifies and closes.
                </h2>
                <p className="mt-5 text-lg leading-relaxed text-muted-foreground max-w-[60ch]">
                  Train HopeChat on your own business documents, catalogs, and URLs. It recognizes buying intent, answers accurately 24/7 without hallucinations, and triggers real actions inside your CRM.
                </p>

                <div className="mt-10 grid sm:grid-cols-2 gap-x-10 border-t border-hc-ink/15">
                  {[
                    { icon: Target, title: "Intent Detection", desc: "Spot high-value leads instantly and prioritize conversations that drive revenue." },
                    { icon: Brain, title: "Data-Driven Memory", desc: "Train AI in minutes using PDFs, web links, and Google Sheets for accurate replies." },
                    { icon: Cpu, title: "Real Actions, Not Replies", desc: "Auto-trigger workflows, update pipeline stages, and assign to reps seamlessly." },
                    { icon: Layers, title: "WhatsApp Flow Buttons", desc: "Interactive buttons, list menus, and forms to guide buyers straight to payment." },
                  ].map((item) => (
                    <div key={item.title} className="border-b border-hc-ink/15 py-5">
                      <h3 className="flex items-center gap-2.5 text-base font-bold text-hc-ink">
                        <item.icon className="size-5 text-hc-leaf" />
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                    </div>
                  ))}
                </div>

                <Link href="/signup" className={cn(btnLeaf, "mt-9 h-12 px-7")}>
                  Start Free Trial
                </Link>
              </div>

              {/* Chat Widget */}
              <div className="w-full max-w-md mx-auto lg:mx-0 lg:justify-self-end">
                <div className="rounded-[28px] bg-white overflow-hidden ring-1 ring-hc-line shadow-[0_30px_60px_-35px_rgba(15,77,58,0.45)]">
                  <div className="px-4 py-3.5 bg-hc-wall text-white flex items-center gap-2">
                    <span className="size-2 rounded-full bg-hc-sun" />
                    <span className="text-sm font-bold">HopeChat Assistant</span>
                    <span className="text-[11px] text-white/80 ml-auto font-semibold bg-white/10 px-2 py-0.5 rounded-full">Online 24/7</span>
                  </div>
                  <div className="p-4 space-y-3 min-h-[260px] bg-[#f3f1ea]">
                    <div className="flex gap-2 items-start">
                      <div className="size-7 rounded-full bg-hc-wall text-white flex items-center justify-center text-[10px] font-bold shrink-0">H</div>
                      <div className="bg-white px-3.5 py-2.5 rounded-2xl rounded-tl-md text-[13px] leading-snug max-w-[85%] text-hc-ink">
                        👋 Hi! I&apos;m your HopeChat virtual agent. Looking for our wholesale price list or retail catalog?
                      </div>
                    </div>
                    <div className="flex gap-2 items-start ml-auto flex-row-reverse max-w-[85%]">
                      <div className="size-7 rounded-full bg-hc-line text-hc-ink flex items-center justify-center text-[10px] font-bold shrink-0">U</div>
                      <div className="bg-[#d9f5d0] text-hc-ink px-3.5 py-2.5 rounded-2xl rounded-tr-md text-[13px] leading-snug">
                        Do you ship to Mombasa and Nairobi?
                      </div>
                    </div>
                    <div className="flex gap-2 items-start">
                      <div className="size-7 rounded-full bg-hc-wall text-white flex items-center justify-center text-[10px] font-bold shrink-0">H</div>
                      <div className="bg-white px-3.5 py-2.5 rounded-2xl rounded-tl-md text-[13px] leading-snug max-w-[85%] text-hc-ink">
                        Yes! We deliver across Kenya in 2–3 days. Orders over KSh 15,000 qualify for free express shipping. Ready to place an order?
                      </div>
                    </div>
                  </div>
                  <div className="p-3 border-t border-hc-line bg-white">
                    <div className="bg-hc-sage rounded-full px-4 py-2 text-muted-foreground text-[12px]">
                      Type your message or tap an option...
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── LIVE SANDBOX PLAYGROUND ─── */}
        <InteractivePlayground />

        {/* ─── FEATURES ─── */}
        <section id="features" className="py-20 lg:py-28 bg-white border-t border-hc-line">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionHead
              label="Comprehensive Feature Suite"
              labelIcon={Sparkles}
              title="Everything you need to grow on WhatsApp"
              intro="Speed up your entire sales funnel with automation that captures leads, replies instantly, and closes more — all on WhatsApp."
            />

            {/* Feature Category Tabs */}
            <div className="mt-12 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <div role="tablist" aria-label="Feature categories" className="inline-flex min-w-max items-center gap-1 rounded-full bg-hc-sage p-1.5">
                {FEATURE_CATEGORIES.map((cat) => {
                  const isSelected = selectedFeatureCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      id={`feature-tab-${cat.id}`}
                      aria-selected={isSelected}
                      aria-controls="feature-panel"
                      onClick={() => setSelectedFeatureCategory(cat.id)}
                      className={cn(
                        "relative flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer select-none",
                        focusRing,
                        isSelected ? "text-white" : "text-hc-ink/70 hover:text-hc-ink",
                      )}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="activeFeatureCategoryTab"
                          className="absolute inset-0 -z-0 rounded-full bg-hc-wall"
                          transition={{ type: "spring", stiffness: 450, damping: 35 }}
                        />
                      )}
                      <cat.icon className="relative size-4 shrink-0" />
                      <span className="relative">{cat.label}</span>
                      <span
                        className={cn(
                          "relative rounded-full px-1.5 py-px text-[11px] font-bold tabular-nums",
                          isSelected ? "bg-hc-sun text-hc-ink" : "bg-white text-hc-ink/60",
                        )}
                      >
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Feature Content */}
            <div className="mt-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedFeatureCategory}
                  id="feature-panel"
                  role="tabpanel"
                  aria-labelledby={`feature-tab-${selectedFeatureCategory}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className={cn(
                    "grid gap-5",
                    selectedFeatureCategory === "broadcasts"
                      ? "grid-cols-1 md:grid-cols-3"
                      : selectedFeatureCategory === "education"
                      ? "grid-cols-1 md:grid-cols-2 max-w-5xl"
                      : "grid-cols-1 md:grid-cols-2"
                  )}
                >
                  {displayedFeatures.map((feature) => (
                    <article
                      key={feature.title}
                      className="flex flex-col rounded-[22px] border border-hc-line bg-white p-6 sm:p-7"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <feature.icon className={cn("size-6", feature.color)} />
                        <span className="text-xs font-semibold text-muted-foreground">
                          {FEATURE_CATEGORIES.find((c) => c.id === feature.category)?.tag}
                        </span>
                      </div>

                      <h3 className="mt-4 hc-display text-[1.75rem] text-hc-ink">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                        {feature.desc}
                      </p>

                      {/* Product illustration */}
                      <div className="mt-5 rounded-2xl bg-hc-sage p-3 sm:p-4">
                        {feature.mock}
                      </div>

                      <ul className="mt-5 space-y-2">
                        {feature.points.map((pt, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-sm text-hc-ink">
                            <Check className="mt-0.5 size-4 shrink-0 text-hc-leaf" strokeWidth={2.5} />
                            <span className="leading-snug">{pt}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-auto pt-6">
                        <div className="flex items-center justify-between border-t border-hc-line pt-4 text-sm">
                          <Link href="/signup" className={cn("rounded font-bold text-hc-leaf underline decoration-hc-sun decoration-2 underline-offset-4 hover:text-hc-wall", focusRing)}>
                            Start Free Trial
                          </Link>
                          <span className="text-xs text-muted-foreground">Included in plan</span>
                        </div>
                      </div>
                    </article>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* ─── ROI & TIME SAVINGS CALCULATOR ─── */}
        <RoiCalculator />

        {/* ─── INTEGRATIONS ─── */}
        <section id="integrations" className="py-20 lg:py-28 bg-white border-t border-hc-line">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionHead
              label="Ecosystem"
              title="Connects to the tools you already run"
              intro="HopeChat plugs straight into WhatsApp, spreadsheets, calendars, and your external databases — no complex code required."
            />

            <ul className="mt-12 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-l border-t border-hc-line">
              {[
                { name: "WhatsApp Cloud", icon: MessageSquare, status: "Official API" },
                { name: "Google Sheets", icon: Database, status: "Private live lookups" },
                { name: "Cal.com", icon: CalendarCheck, status: "Live Booking" },
                { name: "REST APIs", icon: Webhook, status: "Webhooks" },
                { name: "Shopify", icon: ShoppingCart, status: "Coming Soon" },
              ].map((item) => (
                <li key={item.name} className="flex flex-col gap-6 border-b border-r border-hc-line p-5 sm:p-6">
                  <item.icon className={cn("size-7", item.status === "Coming Soon" ? "text-hc-ink/35" : "text-hc-leaf")} />
                  <div>
                    <span className="block text-base font-bold text-hc-ink">{item.name}</span>
                    <span className={cn("mt-0.5 block text-sm", item.status === "Coming Soon" ? "text-muted-foreground" : "text-hc-leaf")}>
                      {item.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <p className="mt-8 flex items-start gap-2.5 text-[15px] text-hc-ink/80 max-w-3xl">
              <Zap className="mt-0.5 size-4 text-hc-leaf shrink-0" />
              Need custom webhooks or enterprise ERP connectors? We provide full REST API documentation out of the box.
            </p>
          </div>
        </section>

        {/* ─── PRICING ─── */}
        <section id="pricing" className="py-20 lg:py-28 bg-hc-sage">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionHead
              label="Transparent Pricing"
              title="Simple plans that grow with you"
              intro="Every plan includes a 14-day free trial. Connect your WhatsApp Business number, test credits, and pay securely via Mobile Money (MTN, Airtel) or Card, and download a PDF receipt for every payment."
            />

            {/* Monthly vs. Annual Billing Switcher */}
            <div className="mt-10 inline-flex items-center gap-1 rounded-full bg-white p-1.5 ring-1 ring-hc-line" role="group" aria-label="Billing cycle">
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                aria-pressed={billingCycle === "monthly"}
                className={cn(
                  "whitespace-nowrap rounded-full px-3.5 sm:px-5 py-2 text-[13px] sm:text-sm font-semibold transition-colors cursor-pointer",
                  focusRing,
                  billingCycle === "monthly" ? "bg-hc-wall text-white" : "text-hc-ink/70 hover:text-hc-ink",
                )}
              >
                Monthly Billing
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("annual")}
                aria-pressed={billingCycle === "annual"}
                className={cn(
                  "flex items-center gap-1.5 sm:gap-2 whitespace-nowrap rounded-full px-3.5 sm:px-5 py-2 text-[13px] sm:text-sm font-semibold transition-colors cursor-pointer",
                  focusRing,
                  billingCycle === "annual" ? "bg-hc-wall text-white" : "text-hc-ink/70 hover:text-hc-ink",
                )}
              >
                <span>Annual Billing</span>
                <span className="whitespace-nowrap rounded-full bg-hc-sun px-2 py-0.5 text-[11px] font-bold text-hc-ink">
                  Save 10%
                </span>
              </button>
            </div>

            {/* Pricing Columns */}
            <div className="mt-8 grid md:grid-cols-3 gap-5 items-stretch">
              {plans.map((plan) => {
                const currentPrice = billingCycle === "annual" ? plan.priceAnnual : plan.priceMonthly;
                const dark = plan.popular;
                return (
                  <div
                    key={plan.name}
                    className={cn(
                      "relative flex flex-col rounded-[24px] p-7 lg:p-8",
                      dark ? "bg-hc-wall text-white shadow-[0_30px_60px_-30px_rgba(10,58,43,0.6)]" : "bg-white text-hc-ink ring-1 ring-hc-line",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="hc-display text-4xl">{plan.name}</h3>
                      {plan.popular && (
                        <span className="rounded-full bg-hc-sun px-3 py-1 text-xs font-bold text-hc-ink">
                          Most Popular
                        </span>
                      )}
                    </div>
                    <p className={cn("mt-1 text-sm", dark ? "text-white/75" : "text-muted-foreground")}>{plan.tagline}</p>

                    <div className="mt-7 flex items-baseline gap-2">
                      <span className={cn("text-sm font-semibold", dark ? "text-white/80" : "text-hc-ink/70")}>UGX</span>
                      <span className="hc-numeral text-6xl">{currentPrice}</span>
                    </div>
                    <p className={cn("mt-1 text-sm font-semibold", dark ? "text-white/80" : "text-hc-ink/70")}>/ month</p>
                    <p className={cn("mt-3 text-sm", dark ? "text-white" : "text-hc-ink")}>
                      About UGX {perDay(currentPrice)} a day
                    </p>

                    {billingCycle === "annual" ? (
                      <p className={cn("mt-1 text-[13px] font-semibold", dark ? "text-hc-sun" : "text-hc-leaf")}>
                        Billed UGX {plan.annualTotal} / year (Save UGX {plan.annualSavings})
                      </p>
                    ) : (
                      <p className={cn("mt-1 text-[13px]", dark ? "text-white/70" : "text-muted-foreground")}>
                        Billed monthly · Cancel anytime
                      </p>
                    )}

                    <p className={cn("mt-5 inline-flex w-fit items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-semibold", dark ? "bg-white/10 text-white" : "bg-hc-sage text-hc-leaf")}>
                      <Zap className={cn("size-3.5", dark ? "text-hc-sun" : "text-hc-leaf")} />
                      {plan.credits}
                    </p>

                    <ul className={cn("mt-6 flex-1 space-y-3 border-t pt-6", dark ? "border-white/15" : "border-hc-line")}>
                      {plan.features.map((f, j) => (
                        <li key={j} className="flex items-start gap-2.5 text-[15px]">
                          <Check className={cn("mt-0.5 size-4 shrink-0", dark ? "text-hc-sun" : "text-hc-leaf")} strokeWidth={2.5} />
                          {f}
                        </li>
                      ))}
                    </ul>

                    <Link
                      href="/signup"
                      className={cn("mt-8 h-12 w-full", dark ? btnSun : btnOutline)}
                    >
                      Start Free Trial
                    </Link>
                  </div>
                );
              })}
            </div>

            <p className="mt-8 flex items-start gap-2.5 text-[15px] text-hc-ink/80 max-w-3xl">
              <Zap className="mt-0.5 size-4 text-hc-leaf shrink-0" />
              Prepay and save: 3 months at standard rate, 6 months get 5% discount, 12 months get 10% discount. Powered by Pesapal.
            </p>
          </div>
        </section>

        {/* ─── SETUP SERVICE ─── */}
        <section id="setup-service" className="py-20 lg:py-28 bg-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionHead
              label="White-Glove Onboarding"
              title="Don't have time? We'll set it up for you."
              intro="Our concierge engineering team handles your Meta verification, WhatsApp API credentials, custom flows, and AI assistant training — so you can focus 100% on sales."
            />

            <div className="mt-12 grid md:grid-cols-3 border-t-2 border-hc-ink">
              {[
                {
                  size: "1–5 staff",
                  tag: "Small Business",
                  price: "800,000",
                  features: ["Meta / WhatsApp API configuration", "AI assistant training on your business", "Welcome message & basic automations", "1-hour team onboarding session"],
                },
                {
                  size: "6–20 staff",
                  tag: "Growing Business",
                  price: "1,200,000",
                  popular: true,
                  features: ["Everything in Small", "Broadcast & SMS campaign setup", "Flow-builder automations & follow-up sequences", "Team training (up to 3 hours)"],
                },
                {
                  size: "21+ staff",
                  tag: "Large Business",
                  price: "1,500,000",
                  features: ["Everything in Growing", "Full Meta Business configuration", "Custom integrations (CRM, Sheets, webhooks)", "Dedicated onboarding engineer"],
                },
              ].map((tier) => (
                <div
                  key={tier.tag}
                  className={cn(
                    "flex flex-col border-b border-hc-line py-8 md:border-b-0 md:px-8 md:first:pl-0 md:last:pr-0 md:[&:not(:first-child)]:border-l",
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-bold text-hc-ink">{tier.tag}</h3>
                    {tier.popular && (
                      <span className="rounded-full bg-hc-sun px-3 py-1 text-xs font-bold text-hc-ink">
                        Most Popular
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{tier.size}</p>
                  <div className="mt-6 flex items-baseline gap-2">
                    <span className="text-sm font-semibold text-hc-ink/70">UGX</span>
                    <span className="hc-numeral text-5xl text-hc-ink">{tier.price}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-hc-ink/70">/ one-time</p>
                  <ul className="mt-6 flex-1 space-y-3">
                    {tier.features.map((f, j) => (
                      <li key={j} className="flex items-start gap-2.5 text-[15px] text-hc-ink">
                        <Check className="mt-0.5 size-4 shrink-0 text-hc-leaf" strokeWidth={2.5} />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/request-demo"
                    className={cn("mt-8 h-12 w-full", tier.popular ? btnLeaf : btnOutline)}
                  >
                    Request Setup & Demo
                  </Link>
                </div>
              ))}
            </div>

            <p className="mt-8 flex items-start gap-2.5 text-[15px] text-hc-ink/80 max-w-3xl">
              <Sparkles className="mt-0.5 size-4 text-hc-leaf shrink-0" />
              Not sure which package fits? Book a free demo call and we will evaluate your tech stack.
            </p>
          </div>
        </section>

        {/* ─── FAQ ─── */}
        <section id="faq" className="py-20 lg:py-28 bg-hc-sage">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-12 lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <SectionLabel>Help & Answers</SectionLabel>
              <h2 className="mt-4 hc-display text-[2.6rem] sm:text-6xl text-hc-ink">
                Frequently asked questions
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-muted-foreground max-w-[44ch]">
                Everything you need to know about setup, official Meta APIs, and billing.
              </p>

              <div className="mt-10 rounded-[22px] bg-white p-6 ring-1 ring-hc-line">
                <p className="text-lg font-bold text-hc-ink">Still have questions?</p>
                <p className="mt-1 text-[15px] text-muted-foreground">Talk to our team on WhatsApp or by email.</p>
                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <a
                    href={WHATSAPP_CHAT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(btnLeaf, "h-11 px-5")}
                  >
                    <MessageSquare className="size-4" /> Chat on WhatsApp
                  </a>
                  <a
                    href="mailto:info@hopechat.net"
                    className={cn(btnOutline, "h-11 px-5")}
                  >
                    <Mail className="size-4" /> Email us
                  </a>
                </div>
              </div>
            </div>

            <div className="border-t-2 border-hc-ink">
              {faqs.map((faq, i) => (
                <div key={i} className="border-b border-hc-ink/15">
                  <h3>
                    <button
                      type="button"
                      id={`faq-question-${i}`}
                      aria-expanded={activeFaq === i}
                      aria-controls={`faq-answer-${i}`}
                      onClick={() => setActiveFaq(activeFaq === i ? null : i)}
                      className="group flex w-full items-start justify-between gap-6 py-5 text-left text-base sm:text-lg font-semibold text-hc-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hc-leaf rounded-sm"
                    >
                      <span className="group-hover:underline decoration-hc-sun decoration-2 underline-offset-4">{faq.q}</span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full transition-[transform,background-color] duration-300",
                          activeFaq === i ? "rotate-45 bg-hc-wall text-white" : "bg-white text-hc-ink ring-1 ring-hc-line",
                        )}
                      >
                        <Plus className="size-4" />
                      </span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {activeFaq === i && (
                      <motion.div
                        id={`faq-answer-${i}`}
                        role="region"
                        aria-labelledby={`faq-question-${i}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <p className="pb-6 pr-12 text-[15px] leading-relaxed text-hc-ink/75 max-w-[68ch]">
                          {faq.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── CTA BANNER: back to the painted wall ─── */}
        <section className="bg-hc-wall text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 md:py-28">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/25 px-3.5 py-1.5 text-sm font-medium text-white/90">
              <Sparkles className="size-4 text-hc-sun" /> Start within 5 minutes
            </p>
            <h2 className="mt-6 hc-display text-[2.75rem] sm:text-7xl lg:text-[5.5rem] max-w-5xl">
              Turn WhatsApp into your highest-converting sales channel.
            </h2>
            <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:items-end">
              <p className="text-lg leading-relaxed text-white/80 max-w-[52ch]">
                Automate customer chats, broadcasts, and lead follow-ups, all from one WhatsApp number, with HopeChat.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 lg:justify-end">
                <Link href="/signup" className={cn(btnSun, "h-13 px-8 text-base w-full sm:w-auto")}>
                  Start 14-Day Free Trial
                </Link>
                <Link href="/request-demo" className={cn(btnOnWall, "h-13 px-8 text-base w-full sm:w-auto")}>
                  Schedule a Demo
                </Link>
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* ─── FOOTER ─── */}
      <footer className="bg-hc-wall-deep text-white pt-16 pb-28 md:pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-x-8 gap-y-10">
            <div className="col-span-2 md:col-span-2 space-y-4">
              <Link href="/" className={cn("inline-flex items-center gap-2.5 rounded-lg", focusRingDark)}>
                <LogoMark onDark />
                <span className="hc-display text-3xl leading-none">HopeChat</span>
              </Link>
              <p className="text-sm text-white/70 leading-relaxed max-w-sm">
                The WhatsApp CRM and automation platform built for East African businesses. Automate conversations, run broadcast campaigns, build no-code chatbots, and connect your existing tools — all on the official WhatsApp Business API.
              </p>
              <p className="text-sm font-semibold text-white/85">Built by HopeTech Solutions Ltd · Kampala, Uganda</p>
              <div className="space-y-2 pt-1">
                <a href="tel:+256763149276" className={cn("flex w-fit items-center gap-2 rounded text-sm text-white/80 hover:text-hc-sun", focusRingDark)}>
                  <Phone className="size-4 text-hc-sun" /> +256 763 149 276
                </a>
                <a href="mailto:info@hopechat.net" className={cn("flex w-fit items-center gap-2 rounded text-sm text-white/80 hover:text-hc-sun", focusRingDark)}>
                  <Mail className="size-4 text-hc-sun" /> info@hopechat.net
                </a>
              </div>
            </div>

            <FooterColumn title="Product" links={[
              ["Shared Inbox", "#features"],
              ["AI Assistant", "#features"],
              ["Broadcasts", "#features"],
              ["SMS", "#features"],
              ["Mobile App", "#features"],
              ["Pricing", "#pricing"],
            ]} />

            <FooterColumn title="Features" links={[
              ["Coexistence", "#features"],
              ["Follow-ups", "#features"],
              ["WhatsApp Ads", "#features"],
              ["Flow Builder", "#features"],
              ["Tests & Practice", "#features"],
              ["Smart Screening", "#features"],
              ["Team Inbox", "#features"],
              ["Mobile App", "#features"],
            ]} />

            <FooterColumn title="Integrations" links={[
              ["WhatsApp", "#integrations"],
              ["Google Sheets", "#integrations"],
              ["Cal.com", "#integrations"],
              ["REST API", "#integrations"],
            ]} />

            <FooterColumn title="Company" links={[
              ["Request a Demo", "/request-demo"],
              ["Docs & Guides", DOCS_URL],
              ["Setup Service", "#setup-service"],
              ["+256 763 149 276", "tel:+256763149276"],
              ["Email Us", "mailto:info@hopechat.net"],
              ["Privacy Policy", "/privacy"],
              ["Terms of Service", "/terms"],
              ["Refund Policy", "/terms#refunds"],
            ]} />
          </div>

          <div className="mt-14 pt-6 border-t border-white/15 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-white/60">
            <p>© {new Date().getFullYear()} HopeChat by HopeTech Solutions Ltd. All rights reserved.</p>
            <div className="flex gap-6">
              <Link href="/privacy" className={cn("rounded hover:text-hc-sun", focusRingDark)}>Privacy Policy</Link>
              <Link href="/terms" className={cn("rounded hover:text-hc-sun", focusRingDark)}>Terms of Service</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* ─── FLOATING CONTACT (desktop) ─── */}
      <a
        href={WHATSAPP_CHAT_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with HopeChat on WhatsApp"
        className="group fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full bg-hc-sun py-3 pl-3 pr-3 text-hc-ink shadow-[0_14px_30px_-12px_rgba(10,58,43,0.6)] ring-1 ring-black/5 transition-[padding] duration-300 hover:pr-5 focus-visible:pr-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hc-wall md:flex"
      >
        <MessageSquare className="size-5" />
        <span className="max-w-0 overflow-hidden whitespace-nowrap text-sm font-bold transition-all duration-300 group-hover:max-w-40 group-focus-visible:max-w-40">
          Chat with us
        </span>
      </a>

      {/* ─── STICKY CTA (mobile) ─── */}
      <AnimatePresence>
        {pastHero && !mobileOpen && (
          <motion.div
            initial={{ y: 96 }}
            animate={{ y: 0 }}
            exit={{ y: 96 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="fixed inset-x-0 bottom-0 z-40 border-t border-hc-line bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_30px_-12px_rgba(10,58,43,0.25)] md:hidden"
          >
            <div className="flex items-center gap-2">
              <Link href="/signup" className={cn(btnLeaf, "h-12 flex-1")}>
                Start Free Trial
              </Link>
              <a
                href={WHATSAPP_CHAT_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat with HopeChat on WhatsApp"
                className={cn("flex size-12 shrink-0 items-center justify-center rounded-full bg-hc-sun text-hc-ink", focusRing)}
              >
                <MessageSquare className="size-5" />
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
    </MotionConfig>
  );
}

/* ─── Shared pieces ─── */

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hc-leaf focus-visible:ring-offset-2 focus-visible:ring-offset-white";
const focusRingDark =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hc-sun focus-visible:ring-offset-2 focus-visible:ring-offset-hc-wall-deep";

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-full font-bold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";
/** Sign-paint yellow: the primary action on a green wall. */
const btnSun = cn(btnBase, "bg-hc-sun text-hc-ink hover:bg-[#ffd451] focus-visible:ring-white focus-visible:ring-offset-hc-wall");
/** Secondary action on a green wall. */
const btnOnWall = cn(btnBase, "text-white ring-1 ring-inset ring-white/40 hover:bg-white/10 focus-visible:ring-white focus-visible:ring-offset-hc-wall");
/** Primary action on light backgrounds. */
const btnLeaf = cn(btnBase, "bg-hc-leaf text-white hover:bg-hc-wall focus-visible:ring-hc-leaf focus-visible:ring-offset-white");
/** Secondary action on light backgrounds. */
const btnOutline = cn(btnBase, "bg-white text-hc-ink ring-1 ring-inset ring-hc-line hover:ring-hc-ink focus-visible:ring-hc-leaf focus-visible:ring-offset-white");

function LogoMark({ onDark = false }: { onDark?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9 items-center justify-center rounded-[12px] rounded-bl-[4px]",
        onDark ? "bg-hc-sun text-hc-ink" : "bg-hc-wall text-hc-sun",
      )}
    >
      <MessageSquare className="size-[18px]" strokeWidth={2.4} />
    </span>
  );
}

function SectionLabel({
  children,
  icon: Icon,
}: {
  children: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <p className="flex items-center gap-2 text-sm font-semibold text-hc-leaf">
      {Icon ? <Icon className="size-4" /> : <span aria-hidden="true" className="h-[3px] w-6 rounded-full bg-hc-sun" />}
      {children}
    </p>
  );
}

function SectionHead({
  label,
  labelIcon,
  title,
  intro,
}: {
  label: string;
  labelIcon?: React.ComponentType<{ className?: string }>;
  title: string;
  intro: string;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-12">
      <div className="lg:col-span-7">
        <SectionLabel icon={labelIcon}>{label}</SectionLabel>
        <h2 className="mt-4 hc-display text-[2.6rem] sm:text-6xl lg:text-[4.25rem] text-hc-ink">{title}</h2>
      </div>
      <p className="text-lg leading-relaxed text-muted-foreground lg:col-span-5 lg:pb-2 max-w-[56ch]">{intro}</p>
    </div>
  );
}

function ChatIn({ children, delay }: { children: React.ReactNode; delay: number }) {
  return (
    <motion.div
      className="flex gap-2 max-w-[85%]"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
    >
      <div className="size-6 rounded-full bg-hc-line text-hc-ink flex items-center justify-center text-[10px] font-bold shrink-0">U</div>
      <div className="bg-white text-hc-ink px-3.5 py-2 rounded-2xl rounded-tl-md text-xs font-medium shadow-[0_1px_0_rgba(15,42,34,0.08)]">
        {children}
      </div>
    </motion.div>
  );
}

function ChatOut({ children, delay }: { children: React.ReactNode; delay: number }) {
  return (
    <motion.div
      className="flex gap-2 max-w-[88%] ml-auto flex-row-reverse"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
    >
      <div className="size-6 rounded-full bg-hc-wall text-hc-sun flex items-center justify-center text-[10px] font-bold shrink-0">AI</div>
      <div className="bg-hc-wall text-white px-3.5 py-2.5 rounded-2xl rounded-tr-md text-xs">
        {children}
        <div className="mt-1 flex items-center justify-end gap-1 text-[9px] text-white/70">
          <span>Just now</span>
          <span className="text-hc-sun font-bold">✓✓</span>
        </div>
      </div>
    </motion.div>
  );
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h2 className="text-sm font-bold text-hc-sun mb-4">{title}</h2>
      <ul className="space-y-2.5 text-sm text-white/75">
        {links.map(([label, href]) => {
          const cls = cn("rounded hover:text-white hover:underline decoration-hc-sun underline-offset-4", focusRingDark);
          const external = href.startsWith("http");
          const raw = external || href.startsWith("tel:") || href.startsWith("mailto:");
          return (
            <li key={label + href}>
              {raw ? (
                <a href={href} className={cls} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {label}
                </a>
              ) : (
                <Link href={href} className={cls}>{label}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
