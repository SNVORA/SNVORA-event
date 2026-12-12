"use client";

import { useState } from "react";
import Link from "next/link";
import { Instagram, LifeBuoy, Mail, MessageCircle, Send } from "lucide-react";

export default function ContactPage() {
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919883129096";
  const businessEmail = process.env.NEXT_PUBLIC_BUSINESS_EMAIL || "snvora2231@gmail.com";
  const instagramUrl =
    process.env.NEXT_PUBLIC_INSTAGRAM_URL ||
    "https://www.instagram.com/thesnvora.event?jplx=d3JpdmJ2OHF1emQx";
  const instagramHandle =
    process.env.NEXT_PUBLIC_INSTAGRAM_HANDLE || "@thesnvora.event";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState<
    "general" | "booking_support" | "complaint" | "provider_onboarding"
  >("general");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          category,
          subject,
          message,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setStatus({ type: "err", text: data.error || "Unable to send message." });
      } else {
        setStatus({
          type: "ok",
          text: data.message || "Message received! Our support desk will reach out.",
        });
        setSubject("");
        setMessage("");
      }
    } catch {
      setStatus({ type: "err", text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-lavender-50/40 pb-20">
      <section className="bg-royal-gradient py-14 text-white">
        <div className="snvora-container max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">
            Customer &amp; Partner Support
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl">
            Contact SNVORA
          </h1>
          <p className="mt-3 text-sm text-lavender-100/90 sm:text-base">
            Have questions about a celebration booking, provider onboarding, or our 2%
            commission model? Our concierge team is here to help.
          </p>
        </div>
      </section>

      <div className="snvora-container mt-10 grid gap-8 lg:grid-cols-12">
        {/* Contact Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-lavender-200 bg-white p-6 shadow-card sm:p-8 lg:col-span-7"
        >
          <h2 className="font-display text-2xl font-bold text-plum-950">
            Send Us a Message or Support Request
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="snvora-label">Your Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="snvora-input"
              />
            </div>
            <div>
              <label className="snvora-label">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="snvora-input"
              />
            </div>
            <div>
              <label className="snvora-label">Mobile / WhatsApp</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98..."
                className="snvora-input"
              />
            </div>
            <div>
              <label className="snvora-label">Topic</label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as
                      | "general"
                      | "booking_support"
                      | "complaint"
                      | "provider_onboarding"
                  )
                }
                className="snvora-input"
              >
                <option value="general">General Enquiry</option>
                <option value="booking_support">Booking Support</option>
                <option value="provider_onboarding">Provider Onboarding</option>
                <option value="complaint">Complaint / Escalation</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="snvora-label">Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="How can we help?"
                className="snvora-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="snvora-label">Message *</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share booking code, city, or details..."
                className="snvora-input"
              />
            </div>
          </div>

          {status && (
            <div
              className={`mt-4 rounded-xl p-3 text-xs font-medium ${
                status.type === "ok"
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {status.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="snvora-btn-primary mt-6"
          >
            <Send className="h-4 w-4" />
            <span>{submitting ? "Sending..." : "Submit Support Request"}</span>
          </button>
        </form>

        {/* Direct Channels */}
        <aside className="space-y-5 lg:col-span-5">
          <div className="rounded-3xl border border-lavender-200 bg-white p-6 shadow-card">
            <h3 className="font-display text-2xl font-bold text-plum-950">
              Direct Concierge Channels
            </h3>
            <div className="mt-5 space-y-4">
              <a
                href={`https://wa.me/${whatsappNumber}?text=Hello%20SNVORA%20Team%2C%20I%20need%20assistance%20with%20my%20event.`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 transition hover:bg-emerald-100/70"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <MessageCircle className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-emerald-950">
                    WhatsApp Enquiry
                  </p>
                  <p className="text-xs text-emerald-800">
                    Instant chat for Indian wedding &amp; event planning
                  </p>
                </div>
              </a>

              <a
                href={`mailto:${businessEmail}`}
                className="flex items-center gap-3.5 rounded-2xl border border-lavender-200 bg-lavender-50/60 p-4 transition hover:bg-lavender-100/60"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-plum-800 text-white">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-plum-950">Business Email</p>
                  <p className="text-xs text-slate-600">{businessEmail}</p>
                </div>
              </a>

              <a
                href={instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3.5 rounded-2xl border border-lavender-200 bg-lavender-50/60 p-4 transition hover:bg-lavender-100/60"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-plum-800 to-gold-500 text-white">
                  <Instagram className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-plum-950">Instagram</p>
                  <p className="text-xs text-slate-600">{instagramHandle}</p>
                </div>
              </a>
            </div>
          </div>

          <div className="rounded-3xl border border-lavender-200 bg-white p-6 shadow-card">
            <div className="flex items-center gap-2 text-plum-950">
              <LifeBuoy className="h-5 w-5 text-plum-700" />
              <h3 className="font-display text-xl font-bold">
                Looking for Quick Answers?
              </h3>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Explore our Frequently Asked Questions covering customer bookings,
              provider verification, and our 2% deal commission.
            </p>
            <Link href="/faq" className="snvora-btn-outline mt-4 !py-2 text-xs">
              Visit FAQs
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
