"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck2,
  CreditCard,
  Heart,
  History,
  Settings,
  Star,
  User,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BookingRecord, ProviderRecord, ReviewRecord } from "@/types";
import { formatINR } from "@/lib/commission";
import { INDIAN_CITIES } from "@/lib/constants";

type TabId = "bookings" | "saved" | "history" | "reviews" | "settings";

const STATUS_BADGE: Record<string, string> = {
  enquiry: "bg-slate-100 text-slate-700",
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-blue-100 text-blue-800",
  confirmed: "bg-lavender-200 text-plum-950",
  completed: "bg-emerald-100 text-emerald-800",
  rejected: "bg-rose-100 text-rose-800",
  cancelled: "bg-slate-200 text-slate-600",
};

export default function CustomerDashboardPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [tab, setTab] = useState<TabId>("bookings");
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [savedProviders, setSavedProviders] = useState<ProviderRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [bannerMsg, setBannerMsg] = useState<string>("");

  // Review modal state
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  // Settings state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Mumbai");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, sRes, rRes] = await Promise.all([
        fetch("/api/bookings", { cache: "no-store" }),
        fetch("/api/saved-providers", { cache: "no-store" }),
        fetch("/api/reviews", { cache: "no-store" }),
      ]);
      if (bRes.ok) {
        const bData = (await bRes.json()) as { bookings: BookingRecord[] };
        setBookings(bData.bookings);
      }
      if (sRes.ok) {
        const sData = (await sRes.json()) as { savedProviders: ProviderRecord[] };
        setSavedProviders(sData.savedProviders || []);
      }
      if (rRes.ok) {
        const rData = (await rRes.json()) as { reviews: ReviewRecord[] };
        setReviews(rData.reviews || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone);
      setCity(user.city || "Mumbai");
      void loadDashboard();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading, loadDashboard]);

  async function handleCancelBooking(bookingId: string) {
    if (!window.confirm("Are you sure you want to cancel this booking request?")) {
      return;
    }
    const res = await fetch(`/api/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "cancelled" }),
    });
    const data = (await res.json()) as { error?: string };
    if (res.ok) {
      setBannerMsg("Booking cancelled.");
      await loadDashboard();
    } else {
      setBannerMsg(data.error || "Unable to cancel booking.");
    }
  }

  async function handleRazorpayCheck(bookingId: string) {
    const res = await fetch("/api/payments/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    setBannerMsg(data.message || data.error || "Payment status checked.");
  }

  async function handleRemoveSaved(providerId: string) {
    const res = await fetch("/api/saved-providers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providerId, action: "remove" }),
    });
    if (res.ok) {
      await loadDashboard();
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewBookingId) return;
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId: reviewBookingId,
        rating: reviewRating,
        comment: reviewComment,
      }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    if (res.ok) {
      setBannerMsg(data.message || "Review submitted!");
      setReviewBookingId(null);
      setReviewComment("");
      await loadDashboard();
    } else {
      setBannerMsg(data.error || "Could not submit review.");
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        phone,
        city,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    setBannerMsg(data.message || data.error || "Updated.");
    if (res.ok) {
      setCurrentPassword("");
      setNewPassword("");
      await refreshUser();
    }
  }

  if (authLoading || loading) {
    return (
      <div className="snvora-container py-16 text-center text-sm text-slate-500">
        Loading your Customer Dashboard...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="snvora-container py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-plum-950">
          Customer Dashboard
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Please sign in to view your bookings, saved providers, and reviews.
        </p>
        <Link href="/login?redirect=/dashboard/customer" className="snvora-btn-primary mt-6">
          Login / Sign Up
        </Link>
      </div>
    );
  }

  const activeBookings = bookings.filter(
    (b) => !["completed", "cancelled", "rejected"].includes(b.status)
  );
  const historyBookings = bookings.filter((b) =>
    ["completed", "cancelled", "rejected"].includes(b.status)
  );
  const myReviews = reviews.filter((r) => r.customerId === user.id);

  return (
    <div className="bg-lavender-50/40 pb-20">
      {/* Header */}
      <section className="bg-royal-gradient py-10 text-white">
        <div className="snvora-container flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-gold-300">
              Customer Workspace
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">
              Welcome, {user.fullName}
            </h1>
            <p className="mt-1 text-xs text-lavender-100/85 sm:text-sm">
              {user.email} • {user.phone} • {user.city}
            </p>
          </div>
          <Link href="/services" className="snvora-btn-gold self-start sm:self-auto">
            Explore New Services
          </Link>
        </div>
      </section>

      <div className="snvora-container mt-8">
        {bannerMsg && (
          <div className="mb-6 flex items-center justify-between rounded-2xl border border-plum-700/20 bg-white px-4 py-3 text-sm font-medium text-plum-950 shadow-sm">
            <span>{bannerMsg}</span>
            <button
              type="button"
              onClick={() => setBannerMsg("")}
              className="text-xs font-bold text-plum-700"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-lavender-200 pb-4">
          {[
            { id: "bookings", label: `My Bookings (${activeBookings.length})`, icon: CalendarCheck2 },
            { id: "saved", label: `Saved Providers (${savedProviders.length})`, icon: Heart },
            { id: "history", label: `Booking History (${historyBookings.length})`, icon: History },
            { id: "reviews", label: `My Reviews (${myReviews.length})`, icon: Star },
            { id: "settings", label: "Account Settings", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as TabId)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                  tab === item.id
                    ? "bg-plum-800 text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-lavender-100 hover:text-plum-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Bookings */}
        {tab === "bookings" && (
          <div className="mt-6 space-y-4">
            {activeBookings.length === 0 ? (
              <div className="rounded-2xl border border-lavender-200 bg-white p-10 text-center">
                <p className="font-display text-2xl font-bold text-plum-950">
                  No active bookings yet
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Browse verified professionals and send your first enquiry or booking request.
                </p>
                <Link href="/services" className="snvora-btn-primary mt-5">
                  Find Services
                </Link>
              </div>
            ) : (
              activeBookings.map((bkg) => (
                <div
                  key={bkg.id}
                  className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-plum-700">
                          {bkg.bookingCode}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            STATUS_BADGE[bkg.status] || "bg-slate-100"
                          }`}
                        >
                          {bkg.status}
                        </span>
                        <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-[11px] font-semibold text-plum-900">
                          {bkg.requestType === "enquiry" ? "Enquiry" : "Booking Request"}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-2xl font-bold text-plum-950">
                        {bkg.providerBusinessName}
                      </h3>
                      <p className="text-sm font-medium text-slate-700">
                        {bkg.serviceName} • {bkg.eventType}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Date: <strong>{bkg.eventDate}</strong> • City: {bkg.eventCity}
                        {bkg.eventVenue ? ` • Venue: ${bkg.eventVenue}` : ""}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xs uppercase tracking-wider text-slate-400">
                        Total Agreed / Est. Deal
                      </p>
                      <p className="font-display text-2xl font-bold text-plum-950">
                        {formatINR(bkg.totalDealAmount)}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2 sm:justify-end">
                        {(bkg.status === "accepted" || bkg.status === "confirmed") && (
                          <button
                            type="button"
                            onClick={() => handleRazorpayCheck(bkg.id)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-plum-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-plum-900"
                          >
                            <CreditCard className="h-3.5 w-3.5 text-gold-300" />
                            <span>Proceed to Online Payment</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(bkg.id)}
                          className="rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          Cancel Request
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Saved Providers */}
        {tab === "saved" && (
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {savedProviders.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-lavender-200 bg-white p-10 text-center">
                <p className="font-display text-2xl font-bold text-plum-950">
                  No saved providers yet
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Tap &ldquo;Save Provider&rdquo; on any professional&apos;s profile to shortlist them here.
                </p>
              </div>
            ) : (
              savedProviders.map((prov) => (
                <div
                  key={prov.id}
                  className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={prov.profileImage}
                      alt={prov.businessName}
                      className="h-14 w-14 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-xl font-bold text-plum-950">
                        {prov.businessName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {prov.categoryName} • {prov.city}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-lavender-100 pt-3">
                    <Link
                      href={`/providers/${prov.id}`}
                      className="text-xs font-semibold text-plum-800 underline"
                    >
                      View Profile
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleRemoveSaved(prov.id)}
                      className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Booking History + Write Review */}
        {tab === "history" && (
          <div className="mt-6 space-y-4">
            {historyBookings.length === 0 ? (
              <div className="rounded-2xl border border-lavender-200 bg-white p-10 text-center text-sm text-slate-500">
                No completed or past bookings yet.
              </div>
            ) : (
              historyBookings.map((bkg) => {
                const alreadyReviewed = myReviews.some(
                  (r) => r.bookingId === bkg.id
                );
                return (
                  <div
                    key={bkg.id}
                    className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card"
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-plum-700">
                            {bkg.bookingCode}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              STATUS_BADGE[bkg.status] || "bg-slate-100"
                            }`}
                          >
                            {bkg.status}
                          </span>
                        </div>
                        <h3 className="mt-1 font-display text-xl font-bold text-plum-950">
                          {bkg.providerBusinessName} — {bkg.serviceName}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Event Date: {bkg.eventDate} • Deal Value: {formatINR(bkg.totalDealAmount)}
                        </p>
                      </div>

                      {bkg.status === "completed" && !alreadyReviewed && (
                        <button
                          type="button"
                          onClick={() => setReviewBookingId(bkg.id)}
                          className="snvora-btn-outline !px-4 !py-2 text-xs"
                        >
                          <Star className="h-3.5 w-3.5 text-gold-500" />
                          <span>Write Review</span>
                        </button>
                      )}
                      {alreadyReviewed && (
                        <span className="text-xs font-semibold text-emerald-700">
                          ✓ Review Submitted
                        </span>
                      )}
                    </div>

                    {reviewBookingId === bkg.id && (
                      <form
                        onSubmit={handleSubmitReview}
                        className="mt-4 space-y-3 rounded-xl border border-lavender-200 bg-lavender-50/70 p-4"
                      >
                        <div className="flex items-center gap-3">
                          <label className="text-xs font-bold text-plum-900">
                            Rating:
                          </label>
                          <select
                            value={reviewRating}
                            onChange={(e) => setReviewRating(Number(e.target.value))}
                            className="snvora-input w-32"
                          >
                            <option value={5}>5 ★ Excellent</option>
                            <option value={4}>4 ★ Great</option>
                            <option value={3}>3 ★ Good</option>
                            <option value={2}>2 ★ Fair</option>
                            <option value={1}>1 ★ Poor</option>
                          </select>
                        </div>
                        <textarea
                          rows={3}
                          required
                          maxLength={1000}
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder="Share your experience with this professional..."
                          className="snvora-input"
                        />
                        <div className="flex gap-2">
                          <button type="submit" className="snvora-btn-primary !py-2 text-xs">
                            Submit Review
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewBookingId(null)}
                            className="rounded-full border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* My Reviews */}
        {tab === "reviews" && (
          <div className="mt-6 space-y-4">
            {myReviews.length === 0 ? (
              <div className="rounded-2xl border border-lavender-200 bg-white p-10 text-center text-sm text-slate-500">
                You haven&apos;t submitted any reviews yet. Reviews unlock once a booking is completed.
              </div>
            ) : (
              myReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-bold text-plum-950">
                      {rev.providerBusinessName}
                    </h3>
                    <span className="rounded-full bg-gold-50 px-3 py-1 text-xs font-bold text-gold-600">
                      {rev.rating}.0 ★
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{rev.comment}</p>
                </div>
              ))
            )}
          </div>
        )}

        {/* Account Settings */}
        {tab === "settings" && (
          <form
            onSubmit={handleSaveSettings}
            className="mt-6 max-w-xl rounded-2xl border border-lavender-200 bg-white p-6 shadow-card"
          >
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-plum-950">
              <User className="h-5 w-5 text-plum-700" />
              <span>Profile &amp; Account Settings</span>
            </h2>
            <div className="mt-5 space-y-4">
              <div>
                <label className="snvora-label">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="snvora-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="snvora-label">Mobile Number</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="snvora-input"
                  />
                </div>
                <div>
                  <label className="snvora-label">City</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="snvora-input"
                  >
                    {INDIAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="border-t border-lavender-100 pt-4">
                <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Change Password (Optional)
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="snvora-input"
                  />
                  <input
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (8+ chars)"
                    className="snvora-input"
                  />
                </div>
              </div>
              <button type="submit" className="snvora-btn-primary">
                Save Changes
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
