"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarCheck2,
  CheckCircle2,
  Heart,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Star,
  Clock,
  Award,
} from "lucide-react";
import { ProviderRecord, ReviewRecord } from "@/types";
import { formatINR } from "@/lib/commission";
import { INDIAN_CITIES } from "@/lib/constants";
import { useAuth } from "./AuthProvider";
import { CommissionBreakdownCard } from "./CommissionBreakdownCard";

interface Props {
  provider: ProviderRecord;
  reviews: ReviewRecord[];
}

export function ProviderProfileClient({ provider, reviews }: Props) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const todayIst = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });

  const [saved, setSaved] = useState(false);
  const [selectedService, setSelectedService] = useState(
    provider.availableServices[0]?.title || `${provider.categoryName} Package`
  );
  const [dealAmount, setDealAmount] = useState<number>(
    provider.availableServices[0]?.price || provider.startingPrice
  );
  const [requestType, setRequestType] = useState<"booking" | "enquiry">("booking");
  const [eventType, setEventType] = useState("Wedding");
  const [eventDate, setEventDate] = useState("");
  const [eventCity, setEventCity] = useState(provider.city);
  const [eventVenue, setEventVenue] = useState("");
  const [guestCount, setGuestCount] = useState("250");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    async function checkSaved() {
      if (!user) return;
      const res = await fetch("/api/saved-providers");
      if (res.ok) {
        const data = (await res.json()) as { savedProviderIds?: string[] };
        setSaved(Boolean(data.savedProviderIds?.includes(provider.id)));
      }
    }
    void checkSaved();
  }, [user, provider.id]);

  async function toggleSaved() {
    if (!user) {
      router.push(`/login?redirect=/providers/${provider.id}`);
      return;
    }
    const res = await fetch("/api/saved-providers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providerId: provider.id }),
    });
    if (res.ok) {
      const data = (await res.json()) as { saved: boolean };
      setSaved(data.saved);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (authLoading) return;
    setStatusMsg(null);

    if (!user) {
      router.push(`/login?redirect=/providers/${provider.id}`);
      return;
    }

    if (user.role !== "customer") {
      setStatusMsg({
        type: "error",
        text: "Please sign in with a Customer account to send a booking or enquiry request.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: provider.id,
          serviceName: selectedService,
          eventType,
          eventDate,
          eventCity,
          eventVenue,
          guestCount: Number(guestCount) || undefined,
          notes,
          requestType,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setStatusMsg({
          type: "error",
          text: data.error || "Unable to submit request.",
        });
      } else {
        setStatusMsg({
          type: "success",
          text: data.message || "Request sent successfully!",
        });
        setNotes("");
      }
    } catch {
      setStatusMsg({
        type: "error",
        text: "Network error. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-lavender-50/40 pb-20">
      {/* Cover Banner */}
      <section className="relative h-72 overflow-hidden bg-plum-950 sm:h-80">
        <img
          src={provider.coverImage || provider.profileImage}
          alt={provider.businessName}
          className="h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-plum-950 via-plum-950/50 to-transparent" />

        <div className="snvora-container relative z-10 flex h-full items-end pb-8">
          <div className="flex w-full flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-end gap-4">
              <img
                src={provider.profileImage}
                alt={provider.ownerName}
                className="h-20 w-20 rounded-2xl border-2 border-gold-300 object-cover shadow-xl sm:h-24 sm:w-24"
              />
              <div className="text-white">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-gold-400 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-plum-950">
                    {provider.categoryName}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-0.5 text-xs text-lavender-100 backdrop-blur">
                    <CheckCircle2 className="h-3.5 w-3.5 text-gold-300" />
                    <span>Verified on SNVORA</span>
                  </span>
                </div>
                <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">
                  {provider.businessName}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-lavender-100/90 sm:text-sm">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-gold-300" />
                    {provider.city}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-gold-300" />
                    {provider.yearsExperience}+ yrs experience
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-gold-300">
                    <Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />
                    {provider.ratingAvg > 0 ? provider.ratingAvg.toFixed(1) : "New"} (
                    {provider.reviewCount} reviews)
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleSaved}
              className={`inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-xs font-semibold transition sm:self-auto ${
                saved
                  ? "bg-rose-600 text-white"
                  : "border border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
              }`}
            >
              <Heart className={`h-4 w-4 ${saved ? "fill-white" : ""}`} />
              <span>{saved ? "Saved to Favourites" : "Save Provider"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="snvora-container mt-10 grid gap-8 lg:grid-cols-12">
        {/* Left Column: About, Portfolio, Services, Reviews */}
        <div className="space-y-8 lg:col-span-7">
          {/* About */}
          <section className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card">
            <h2 className="font-display text-2xl font-bold text-plum-950">
              About {provider.businessName}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base">
              {provider.description}
            </p>
            <div className="mt-5 grid gap-3 rounded-xl bg-lavender-50 p-4 text-xs text-slate-700 sm:grid-cols-2">
              <div>
                <span className="font-semibold text-plum-900">Lead Professional:</span>{" "}
                {provider.ownerName}
              </div>
              <div>
                <span className="font-semibold text-plum-900">Availability:</span>{" "}
                <span
                  className={
                    provider.isAvailable
                      ? "font-semibold text-emerald-700"
                      : "font-semibold text-amber-700"
                  }
                >
                  {provider.isAvailable ? "Accepting Bookings" : "Limited Dates"}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="font-semibold text-plum-900">Studio Address:</span>{" "}
                {provider.address}
              </div>
            </div>
          </section>

          {/* Portfolio Gallery */}
          <section className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card">
            <h2 className="font-display text-2xl font-bold text-plum-950">
              Portfolio &amp; Past Celebrations
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {provider.portfolioImages.map((img, i) => (
                <div
                  key={`${provider.id}-img-${i}`}
                  className="overflow-hidden rounded-xl border border-lavender-100 bg-lavender-50"
                >
                  <img
                    src={img}
                    alt={`${provider.businessName} work ${i + 1}`}
                    className="h-56 w-full object-cover transition duration-500 hover:scale-105"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Services & Transparent Pricing */}
          <section className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card">
            <h2 className="font-display text-2xl font-bold text-plum-950">
              Services &amp; Packages
            </h2>
            <div className="mt-4 space-y-3">
              {provider.availableServices.map((srv) => (
                <div
                  key={srv.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-lavender-200/80 bg-lavender-50/40 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <h3 className="font-semibold text-plum-950">{srv.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">{srv.description}</p>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-lg font-bold text-plum-900">
                      {formatINR(srv.price)}
                    </p>
                    <p className="text-[11px] text-slate-500">{srv.unit}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedService(srv.title);
                        setDealAmount(srv.price);
                        document
                          .getElementById("booking-form")
                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="mt-1.5 text-xs font-semibold text-plum-700 underline hover:text-plum-950"
                    >
                      Select Package
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Customer Reviews */}
          <section className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card">
            <h2 className="font-display text-2xl font-bold text-plum-950">
              Verified Customer Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No reviews yet. Complete a booking through SNVORA to leave the first
                verified review!
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-lavender-100 bg-lavender-50/30 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-plum-950">
                        {rev.customerName}
                      </p>
                      <div className="flex items-center gap-1 text-xs font-bold text-gold-600">
                        <Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />
                        <span>{rev.rating}.0</span>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-slate-700">{rev.comment}</p>
                    <p className="mt-2 text-[11px] text-slate-500">
                      {new Date(rev.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        timeZone: "Asia/Kolkata",
                      })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Sticky Booking / Enquiry Form */}
        <aside id="booking-form" className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-lavender-200 bg-white p-6 shadow-card-hover">
            <div className="flex items-center justify-between border-b border-lavender-100 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Starting Package
                </p>
                <p className="font-display text-3xl font-bold text-plum-950">
                  {formatINR(provider.startingPrice)}
                </p>
              </div>
              <div className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <Clock className="mr-1 inline h-3.5 w-3.5" />
                Quick Response
              </div>
            </div>

            {/* Mode Switch */}
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-lavender-100/70 p-1">
              <button
                type="button"
                onClick={() => setRequestType("booking")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                  requestType === "booking"
                    ? "bg-plum-800 text-white shadow-sm"
                    : "text-plum-900"
                }`}
              >
                <CalendarCheck2 className="h-3.5 w-3.5" />
                <span>Booking Request</span>
              </button>
              <button
                type="button"
                onClick={() => setRequestType("enquiry")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                  requestType === "enquiry"
                    ? "bg-plum-800 text-white shadow-sm"
                    : "text-plum-900"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Send Enquiry</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="snvora-label">Selected Service Package</label>
                <input
                  type="text"
                  required
                  value={selectedService}
                  onChange={(e) => setSelectedService(e.target.value)}
                  className="snvora-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="snvora-label">Event Type</label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    className="snvora-input"
                  >
                    <option value="Wedding">Wedding</option>
                    <option value="Sangeet / Mehendi">Sangeet / Mehendi</option>
                    <option value="Reception">Reception</option>
                    <option value="Engagement">Engagement</option>
                    <option value="Birthday / Milestone">Birthday / Milestone</option>
                    <option value="Corporate Gala">Corporate Gala</option>
                  </select>
                </div>
                <div>
                  <label className="snvora-label">Event Date</label>
                  <input
                    type="date"
                    min={todayIst}
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="snvora-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="snvora-label">Event City</label>
                  <select
                    value={eventCity}
                    onChange={(e) => setEventCity(e.target.value)}
                    className="snvora-input"
                  >
                    {INDIAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="snvora-label">Expected Guests</label>
                  <input
                    type="number"
                    min={1}
                    value={guestCount}
                    onChange={(e) => setGuestCount(e.target.value)}
                    className="snvora-input"
                  />
                </div>
              </div>

              <div>
                <label className="snvora-label">
                  Estimated Package Rate (₹)
                </label>
                <div className="rounded-xl border border-lavender-200 bg-lavender-50/70 px-4 py-2.5 text-sm font-semibold text-plum-950">
                  {formatINR(dealAmount)}
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Base package estimate — final agreed amount is confirmed by the provider on acceptance.
                </p>
              </div>

              <div>
                <label className="snvora-label">Venue Name (Optional)</label>
                <input
                  type="text"
                  value={eventVenue}
                  onChange={(e) => setEventVenue(e.target.value)}
                  placeholder="Hotel, banquet hall, or residence"
                  className="snvora-input"
                />
              </div>

              <div>
                <label className="snvora-label">Celebration Notes</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share theme preferences, timing, or custom requirements..."
                  className="snvora-input"
                />
              </div>

              {/* Transparent 2% SNVORA Commission Summary */}
              <CommissionBreakdownCard
                totalDealAmount={dealAmount}
                title="Transparent Deal Summary (2% Platform Fee)"
                compact
              />

              {statusMsg && (
                <div
                  className={`rounded-xl p-3 text-xs font-medium ${
                    statusMsg.type === "success"
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {statusMsg.text}
                  {statusMsg.type === "success" && (
                    <Link
                      href="/dashboard/customer"
                      className="mt-1 block font-bold underline"
                    >
                      View in Customer Dashboard →
                    </Link>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="snvora-btn-primary w-full py-3.5"
              >
                {submitting
                  ? "Submitting..."
                  : user
                    ? requestType === "enquiry"
                      ? "Send Enquiry to Provider"
                      : "Submit Booking Request"
                    : "Sign In to Book / Enquire"}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-plum-700" />
                <span>Transparent 2% SNVORA fee • Verified booking workflow</span>
              </p>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
