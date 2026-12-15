"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarCheck,
  FolderTree,
  CheckCircle2,
  Sparkles,
  ShoppingBag,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ScenarioKey = "retail" | "booking" | "quiz";

interface Scenario {
  id: ScenarioKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tag: string;
}

const scenarios: Scenario[] = [
  {
    id: "retail",
    label: "Product Inquiry & Sales",
    icon: ShoppingBag,
    tag: "E-Commerce",
  },
  {
    id: "booking",
    label: "Appointment Booking",
    icon: CalendarCheck,
    tag: "Services & Clinics",
  },
  {
    id: "quiz",
    label: "WhatsApp Practice Quiz",
    icon: FolderTree,
    tag: "Education & Exams",
  },
];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hc-leaf focus-visible:ring-offset-2 focus-visible:ring-offset-white";
/** Reply buttons inside a green AI bubble. */
const chipBtn =
  "rounded-xl text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hc-sun";

function IncomingBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5 max-w-[85%]">
      <div className="size-7 rounded-full bg-hc-line text-hc-ink flex items-center justify-center text-xs font-bold shrink-0">
        U
      </div>
      <div className="bg-white text-hc-ink px-4 py-2.5 rounded-2xl rounded-tl-md text-[13px] sm:text-sm font-medium shadow-[0_1px_0_rgba(15,42,34,0.08)]">
        {children}
      </div>
    </div>
  );
}

function AiBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5 max-w-[90%] ml-auto flex-row-reverse">
      <div className="size-7 rounded-full bg-hc-wall text-hc-sun flex items-center justify-center text-xs font-bold shrink-0">
        AI
      </div>
      <div className="bg-hc-wall text-white p-4 rounded-2xl rounded-tr-md text-[13px] sm:text-sm space-y-2.5">
        {children}
        <div className="flex justify-end text-[10px] text-white/65">
          <span>Just now · ✓✓ Read</span>
        </div>
      </div>
    </div>
  );
}

export function InteractivePlayground() {
  const [activeScenario, setActiveScenario] = useState<ScenarioKey>("retail");

  // Retail scenario state
  const [retailOrdered, setRetailOrdered] = useState(false);

  // Booking scenario state
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  // Quiz scenario state
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  const resetState = () => {
    setRetailOrdered(false);
    setSelectedSlot(null);
    setSelectedAnswer(null);
  };

  return (
    <section id="demo-playground" className="py-20 lg:py-28 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-12 lg:gap-16 items-start">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-hc-leaf">
            <Sparkles className="size-4" /> Live Sandbox
          </p>
          <h2 className="mt-4 hc-display text-[2.6rem] sm:text-6xl lg:text-[4.25rem] text-hc-ink">
            Try HopeChat live in your browser
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground max-w-[52ch]">
            Tap any scenario below to experience how HopeChat engages customers, answers product inquiries, schedules calls, and scores tests in real time.
          </p>

          {/* Scenario switcher */}
          <div className="mt-8 grid gap-2" role="group" aria-label="Demo scenarios">
            {scenarios.map((sc) => {
              const isActive = activeScenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setActiveScenario(sc.id);
                    resetState();
                  }}
                  className={cn(
                    "flex items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left transition-colors cursor-pointer",
                    focusRing,
                    isActive
                      ? "bg-hc-wall text-white"
                      : "bg-hc-sage text-hc-ink hover:bg-[#e3ebe1]",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-xl",
                      isActive ? "bg-hc-sun text-hc-ink" : "bg-white text-hc-leaf",
                    )}
                  >
                    <sc.icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold">{sc.label}</span>
                    <span className={cn("block text-xs", isActive ? "text-white/70" : "text-muted-foreground")}>
                      {sc.tag}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Interactive WhatsApp Window */}
        <div className="w-full rounded-[28px] bg-white overflow-hidden ring-1 ring-hc-line shadow-[0_40px_80px_-40px_rgba(15,77,58,0.5)]">
          {/* Header */}
          <div className="px-4 py-3.5 bg-hc-wall text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <div className="size-10 rounded-full bg-hc-sun text-hc-ink flex items-center justify-center text-xs font-extrabold">
                  HC
                </div>
                <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-emerald-400 ring-2 ring-hc-wall" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold truncate">HopeChat Interactive Demo</span>
                  <CheckCircle2 className="size-3.5 text-hc-sun shrink-0" />
                </div>
                <p className="text-[11px] text-white/70 truncate">Official Business Solution · Meta Verified</p>
              </div>
            </div>

            <button
              type="button"
              onClick={resetState}
              className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-white/85 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hc-sun"
              title="Reset scenario"
            >
              <RotateCcw className="size-3.5" />
              <span>Reset</span>
            </button>
          </div>

          {/* Interactive Chat Canvas */}
          <div className="p-4 sm:p-6 min-h-[380px] bg-[#f3f1ea]" aria-live="polite">
            <AnimatePresence mode="wait">
              {/* Scenario 1: Retail Product Inquiry */}
              {activeScenario === "retail" && (
                <motion.div
                  key="retail"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3.5"
                >
                  <IncomingBubble>
                    Hi! Do you have the Solar Power Inverter 3kVA in stock in Kampala?
                  </IncomingBubble>

                  <AiBubble>
                    <p className="leading-snug">
                      Yes! We have <strong>8 units</strong> of the 3kVA Pure Sine Wave Inverter in stock at our Kampala store.
                    </p>
                    <div className="bg-white/10 rounded-xl p-3 text-xs text-white/85 space-y-1">
                      <div className="flex justify-between gap-4 font-bold text-white">
                        <span>Price:</span>
                        <span>UGX 1,450,000</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span>Warranty:</span>
                        <span>2 Years Official</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span>Delivery:</span>
                        <span>Free in Kampala today</span>
                      </div>
                    </div>

                    {!retailOrdered ? (
                      <div className="pt-1 flex gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setRetailOrdered(true)}
                          className={cn(chipBtn, "bg-hc-sun text-hc-ink px-3.5 py-2 hover:bg-[#ffd451]")}
                        >
                          ⚡ Reserve 1 Unit via WhatsApp
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-white/10 p-2.5 text-xs font-bold text-white flex items-center gap-1.5">
                        <CheckCircle2 className="size-4 shrink-0 text-hc-sun" />
                        <span>Reserved! Order #UG-8041 generated & sales rep notified.</span>
                      </div>
                    )}
                  </AiBubble>
                </motion.div>
              )}

              {/* Scenario 2: Appointment Booking */}
              {activeScenario === "booking" && (
                <motion.div
                  key="booking"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3.5"
                >
                  <IncomingBubble>
                    I want to book an eye consultation session with the specialist tomorrow.
                  </IncomingBubble>

                  <AiBubble>
                    <p className="leading-snug">
                      Dr. Nsubuga has 3 available consultation slots for tomorrow. Tap a time that works best:
                    </p>

                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      {["10:00 AM", "02:30 PM", "04:00 PM"].map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          aria-pressed={selectedSlot === slot}
                          onClick={() => setSelectedSlot(slot)}
                          className={cn(
                            chipBtn,
                            "px-2 py-2 text-center",
                            selectedSlot === slot
                              ? "bg-hc-sun text-hc-ink"
                              : "bg-white/10 hover:bg-white/20 text-white ring-1 ring-inset ring-white/25",
                          )}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>

                    {selectedSlot && (
                      <div className="rounded-xl bg-white/10 p-2.5 text-xs font-bold text-white flex items-center gap-1.5">
                        <CheckCircle2 className="size-4 shrink-0 text-hc-sun" />
                        <span>Booked for tomorrow at {selectedSlot}! Cal.com sync completed.</span>
                      </div>
                    )}
                  </AiBubble>
                </motion.div>
              )}

              {/* Scenario 3: Interactive Practice Quiz */}
              {activeScenario === "quiz" && (
                <motion.div
                  key="quiz"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3.5"
                >
                  <IncomingBubble>Start Chemistry Drill</IncomingBubble>

                  <AiBubble>
                    <div className="flex items-center justify-between gap-4 border-b border-white/15 pb-1.5 text-[11px] font-bold text-white/75">
                      <span>CHEMISTRY PAPER 1</span>
                      <span>Q1 of 5</span>
                    </div>
                    <p className="font-semibold text-white">
                      What is the atomic number of Carbon (C)?
                    </p>

                    <div className="space-y-1.5 pt-1">
                      {[
                        { id: "A", text: "A. 4", correct: false },
                        { id: "B", text: "B. 6", correct: true },
                        { id: "C", text: "C. 12", correct: false },
                      ].map((opt) => {
                        const isPicked = selectedAnswer === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={isPicked}
                            onClick={() => setSelectedAnswer(opt.id)}
                            className={cn(
                              chipBtn,
                              "w-full text-left px-3 py-2 flex items-center justify-between gap-3",
                              isPicked
                                ? opt.correct
                                  ? "bg-emerald-300 text-hc-ink"
                                  : "bg-rose-300 text-rose-950"
                                : "bg-white/10 hover:bg-white/20 text-white ring-1 ring-inset ring-white/25",
                            )}
                          >
                            <span>{opt.text}</span>
                            {isPicked && (
                              <span>{opt.correct ? "+10 pts ✓" : "Incorrect ✗"}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedAnswer === "B" && (
                      <div className="rounded-xl bg-white/10 p-2.5 text-xs font-bold text-white flex items-center gap-1.5">
                        <CheckCircle2 className="size-4 shrink-0 text-hc-sun" />
                        <span>Correct! Carbon has 6 protons and an atomic number of 6. Score: 10/10.</span>
                      </div>
                    )}
                  </AiBubble>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Interactive footer bar */}
          <div className="px-4 py-3 border-t border-hc-line bg-white flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-hc-leaf animate-pulse" />
              Live interactive simulator
            </span>
            <span className="font-semibold text-hc-leaf">
              Interactive buttons enabled
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
