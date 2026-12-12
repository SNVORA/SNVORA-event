"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, HelpCircle } from "lucide-react";

const FAQS = [
  {
    q: "How does SNVORA help customers plan events?",
    a: "SNVORA brings verified caterers, decorators, photographers, makeup artists, mehndi artists, DJs, wedding planners, and banquet venues together in one marketplace. You can filter by city, budget, ratings, and availability, compare real portfolios, and send direct booking requests.",
  },
  {
    q: "How does SNVORA's 2% commission model work?",
    a: "SNVORA charges a flat 2% commission on the TOTAL agreed deal amount for every successful deal generated through the platform — never just on the advance payment. For example, on a ₹50,000 deal, SNVORA's 2% commission is ₹1,000 and the provider's net payable is ₹49,000 (before any other applicable charges).",
  },
  {
    q: "Is there any fee for customers to browse or request bookings?",
    a: "No. Creating a customer account, comparing portfolios, saving favourite providers, and sending booking enquiries on SNVORA is completely free for customers.",
  },
  {
    q: "How do service providers join SNVORA?",
    a: "Click 'Become a Provider' in the navigation bar, complete your studio details, upload portfolio photographs, add starting pricing and packages, and submit. Our admin team reviews and approves verified profiles quickly.",
  },
  {
    q: "When can a customer write a review for a provider?",
    a: "To keep ratings trustworthy and authentic, customers can submit a verified review once their booking status is marked 'Completed' in the Customer Dashboard.",
  },
  {
    q: "How are online payments handled?",
    a: "SNVORA is architected for Razorpay integration. Once Razorpay credentials are configured by the platform administrator, verified deals support seamless checkout with server-side signature verification.",
  },
];

export default function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="bg-lavender-50/40 pb-20">
      <section className="bg-royal-gradient py-14 text-white">
        <div className="snvora-container max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-gold-300">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Help Center</span>
          </div>
          <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">
            Frequently Asked Questions
          </h1>
          <p className="mt-2 text-sm text-lavender-100/90 sm:text-base">
            Clear answers about bookings, provider onboarding, and SNVORA&apos;s
            transparent 2% commission structure.
          </p>
        </div>
      </section>

      <div className="snvora-container mt-10 max-w-3xl space-y-3">
        {FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.q}
              className="overflow-hidden rounded-2xl border border-lavender-200 bg-white shadow-card"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
              >
                <span className="font-display text-xl font-bold text-plum-950">
                  {item.q}
                </span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-plum-700 transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <div className="border-t border-lavender-100 px-6 pb-5 pt-3 text-sm leading-relaxed text-slate-600">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}

        <div className="mt-8 rounded-2xl border border-lavender-200 bg-white p-6 text-center shadow-card">
          <p className="font-display text-2xl font-bold text-plum-950">
            Still have a question?
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Reach out to the SNVORA support desk anytime.
          </p>
          <Link href="/contact" className="snvora-btn-primary mt-4">
            Contact Support
          </Link>
        </div>
      </div>
    </div>
  );
}
