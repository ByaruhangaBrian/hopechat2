"use client";

import { useState } from "react";
import Link from "next/link";
import { Calculator, Clock, DollarSign, Users, Sparkles } from "lucide-react";

export function RoiCalculator() {
  const [dailyChats, setDailyChats] = useState(60);

  // Calculations based on 3 min manual chat time, 75% automation rate, and 8% lead conversion boost
  const monthlyChats = dailyChats * 30;
  const hoursSavedMonthly = Math.round((monthlyChats * (3.5 / 60)) * 0.75);
  const hoursSavedWeekly = Math.round(hoursSavedMonthly / 4.3);
  // Average retail ticket estimated at 50,000 UGX with conservative 6% recovered sales from instant replies
  const recoveredRevenueUgx = Math.round(monthlyChats * 0.06 * 50000);

  const results = [
    {
      key: "hours",
      icon: Clock,
      label: "Hours Saved",
      value: <>~{hoursSavedMonthly} <span className="text-lg font-semibold text-muted-foreground [font-variation-settings:normal]">hrs/mo</span></>,
      note: <>~{hoursSavedWeekly} hrs saved every week</>,
    },
    {
      key: "revenue",
      icon: DollarSign,
      label: "Extra Sales",
      value: <>UGX {(recoveredRevenueUgx / 1000000).toFixed(1)}M</>,
      note: <>From instant &lt;10s lead replies</>,
    },
    {
      key: "volume",
      icon: Users,
      label: "Volume Handled",
      value: <>{monthlyChats.toLocaleString()} <span className="text-lg font-semibold text-muted-foreground [font-variation-settings:normal]">chats</span></>,
      note: <>75% answered without human delay</>,
    },
  ];

  return (
    <section id="roi-calculator" className="py-20 lg:py-28 bg-hc-sage">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-12">
          <div className="lg:col-span-7">
            <p className="flex items-center gap-2 text-sm font-semibold text-hc-leaf">
              <Calculator className="size-4" /> ROI & Time Calculator
            </p>
            <h2 className="mt-4 hc-display text-[2.6rem] sm:text-6xl lg:text-[4.25rem] text-hc-ink">
              Calculate your time and revenue recovered
            </h2>
          </div>
          <p className="text-lg leading-relaxed text-muted-foreground lg:col-span-5 lg:pb-2 max-w-[56ch]">
            See how many manual hours your team saves every month and how much lost revenue instant automated replies recover.
          </p>
        </div>

        {/* Interactive Calculator */}
        <div className="mt-12 grid lg:grid-cols-2 rounded-[28px] bg-white ring-1 ring-hc-line overflow-hidden">
          {/* Slider Control */}
          <div className="p-6 sm:p-10 lg:border-r border-b lg:border-b-0 border-hc-line flex flex-col">
            <label htmlFor="daily-chats-slider" className="text-lg font-bold text-hc-ink block">
              Daily Customer Inquiries
            </label>
            <p className="mt-1 text-sm text-muted-foreground">
              Incoming WhatsApp messages and lead queries received per day
            </p>

            <div className="mt-8 flex items-baseline gap-3" aria-live="polite">
              <span className="hc-numeral text-[6.5rem] sm:text-[8rem] text-hc-wall">
                {dailyChats}
              </span>
              <span className="text-base font-semibold text-muted-foreground">chats / day</span>
            </div>

            <div className="mt-6 space-y-2.5">
              <input
                id="daily-chats-slider"
                type="range"
                min="10"
                max="400"
                step="10"
                value={dailyChats}
                onChange={(e) => setDailyChats(Number(e.target.value))}
                className="w-full h-2.5 cursor-pointer accent-[#13724b] rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hc-leaf focus-visible:ring-offset-4"
              />
              <div className="flex justify-between text-xs font-medium text-muted-foreground">
                <span>10 chats/day</span>
                <span>100 chats/day</span>
                <span>250 chats/day</span>
                <span>400+ chats/day</span>
              </div>
            </div>
          </div>

          {/* Results ledger */}
          <div className="flex flex-col">
            <dl className="flex-1 divide-y divide-hc-line">
              {results.map((r) => (
                <div key={r.key} className="px-6 py-6 sm:px-10">
                  <dt className="flex items-center gap-2 text-sm font-semibold text-hc-ink/70">
                    <r.icon className="size-4 text-hc-leaf" />
                    {r.label}
                  </dt>
                  <dd className="mt-1">
                    <span className="hc-numeral block text-5xl text-hc-ink">{r.value}</span>
                    <span className="mt-1 block text-sm font-semibold text-hc-leaf">{r.note}</span>
                  </dd>
                </div>
              ))}
            </dl>

            {/* Bottom Callout & CTA */}
            <div className="bg-hc-wall text-white px-6 py-6 sm:px-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="flex items-start gap-2 text-sm font-medium">
                <Sparkles className="mt-0.5 size-4 text-hc-sun shrink-0" />
                <span>
                  Based on {monthlyChats.toLocaleString()} monthly chats, HopeChat pays for itself in less than 3 days.
                </span>
              </p>
              <Link
                href="/signup"
                className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-hc-sun px-6 text-sm font-bold text-hc-ink whitespace-nowrap transition-colors hover:bg-[#ffd451] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-hc-wall"
              >
                Start Free Trial
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
