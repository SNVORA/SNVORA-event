"use client";

import { useState } from "react";
import { Compass, Users, Image as ImageIcon, CalendarCheck2, PartyPopper, Briefcase, Sparkles, TrendingUp, Inbox } from "lucide-react";

const customerSteps = [
  {
    step: "01",
    title: "Explore Services",
    desc: "Browse curated wedding and celebration categories tailored to Indian events.",
    icon: Compass,
  },
  {
    step: "02",
    title: "Discover Professionals",
    desc: "Filter verified caterers, decorators, artists, and venues in your city.",
    icon: Users,
  },
  {
    step: "03",
    title: "Compare Profiles & Portfolios",
    desc: "Review authentic galleries, starting prices, packages, and verified ratings.",
    icon: ImageIcon,
  },
  {
    step: "04",
    title: "Request a Booking",
    desc: "Send direct enquiries or formal booking requests with clear deal pricing.",
    icon: CalendarCheck2,
  },
  {
    step: "05",
    title: "Celebrate Your Occasion",
    desc: "Track your booking status seamlessly and celebrate stress-free.",
    icon: PartyPopper,
  },
];

const providerSteps = [
  {
    step: "01",
    title: "Register on SNVIBE",
    desc: "Submit your event business profile and portfolio in minutes.",
    icon: Briefcase,
  },
  {
    step: "02",
    title: "Create Your Profile",
    desc: "Highlight your city, experience, transparent packages, and specialties.",
    icon: Sparkles,
  },
  {
    step: "03",
    title: "Showcase Your Work",
    desc: "Upload high-resolution photos of past weddings, sangeets, and setups.",
    icon: ImageIcon,
  },
  {
    step: "04",
    title: "Receive Enquiries",
    desc: "Accept or manage genuine customer booking requests from one dashboard.",
    icon: Inbox,
  },
  {
    step: "05",
    title: "Grow Your Business",
    desc: "Close deals with only a flat 2% commission on total agreed deal value.",
    icon: TrendingUp,
  },
];

export function HowItWorksSection() {
  const [audience, setAudience] = useState<"customers" | "providers">("customers");
  const steps = audience === "customers" ? customerSteps : providerSteps;

  return (
    <section className="bg-lavender-50/70 py-20">
      <div className="snvora-container">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-plum-800/15 bg-white px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-plum-800">
              Simple &amp; Transparent
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
              How SNVIBE Works
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-600 sm:text-base">
              Seamless workflows crafted for both families planning milestone celebrations
              and professionals growing their event business.
            </p>
          </div>

          {/* Toggle Pills */}
          <div className="inline-flex rounded-full border border-lavender-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setAudience("customers")}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition sm:text-sm ${
                audience === "customers"
                  ? "bg-plum-800 text-white shadow-sm"
                  : "text-slate-600 hover:text-plum-900"
              }`}
            >
              For Customers
            </button>
            <button
              type="button"
              onClick={() => setAudience("providers")}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition sm:text-sm ${
                audience === "providers"
                  ? "bg-plum-800 text-white shadow-sm"
                  : "text-slate-600 hover:text-plum-900"
              }`}
            >
              For Providers
            </button>
          </div>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={`${audience}-${item.step}`}
                className="relative flex flex-col rounded-2xl border border-lavender-200/90 bg-white p-6 shadow-card transition hover:-translate-y-1 hover:border-gold-400/60"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lavender-100 text-plum-800">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-2xl font-bold text-gold-500/80">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-xl font-bold text-plum-950">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
