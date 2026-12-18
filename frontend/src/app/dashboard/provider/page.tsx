"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeIndianRupee,
  Briefcase,
  CalendarCheck2,
  CheckCircle2,
  ImagePlus,
  Inbox,
  Layers,
  Plus,
  Settings,
  Star,
  Trash2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  BookingRecord,
  BookingStatus,
  CommissionRecord,
  ProviderRecord,
  ProviderServicePackage,
  ReviewRecord,
} from "@/types";
import { calculateCommission, formatINR } from "@/lib/commission";
import { INDIAN_CITIES } from "@/lib/constants";
import { CommissionBreakdownCard } from "@/components/CommissionBreakdownCard";

type ProviderTab =
  | "requests"
  | "earnings"
  | "portfolio"
  | "services"
  | "profile"
  | "history"
  | "reviews"
  | "settings";

export default function ProviderDashboardPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [tab, setTab] = useState<ProviderTab>("requests");
  const [provider, setProvider] = useState<ProviderRecord | null>(null);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [bannerMsg, setBannerMsg] = useState("");

  // Editable deal amounts per booking
  const [dealInputs, setDealInputs] = useState<Record<string, number>>({});

  // Edit Profile fields
  const [businessName, setBusinessName] = useState("");
  const [city, setCity] = useState("Mumbai");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [yearsExperience, setYearsExperience] = useState(1);
  const [startingPrice, setStartingPrice] = useState(15000);
  const [isAvailable, setIsAvailable] = useState(true);

  // Services
  const [services, setServices] = useState<ProviderServicePackage[]>([]);
  const [newSrvTitle, setNewSrvTitle] = useState("");
  const [newSrvDesc, setNewSrvDesc] = useState("");
  const [newSrvPrice, setNewSrvPrice] = useState("25000");
  const [newSrvUnit, setNewSrvUnit] = useState("per event");

  // Upload
  const [uploading, setUploading] = useState(false);

  // Account Settings
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [meRes, bRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/bookings", { cache: "no-store" }),
      ]);
      if (meRes.ok) {
        const meData = (await meRes.json()) as {
          provider: ProviderRecord | null;
        };
        if (meData.provider) {
          const p = meData.provider;
          setProvider(p);
          setBusinessName(p.businessName);
          setCity(p.city);
          setAddress(p.address);
          setDescription(p.description);
          setYearsExperience(p.yearsExperience);
          setStartingPrice(p.startingPrice);
          setIsAvailable(p.isAvailable);
          setServices(p.availableServices);

          const rRes = await fetch(`/api/reviews?providerId=${p.id}`, {
            cache: "no-store",
          });
          if (rRes.ok) {
            const rData = (await rRes.json()) as { reviews: ReviewRecord[] };
            setReviews(rData.reviews);
          }
        }
      }
      if (bRes.ok) {
        const bData = (await bRes.json()) as {
          bookings: BookingRecord[];
          commissions: CommissionRecord[];
        };
        setBookings(bData.bookings);
        setCommissions(bData.commissions);
        setDealInputs((prev) => {
          const next: Record<string, number> = { ...prev };
          for (const b of bData.bookings) {
            if (next[b.id] === undefined || !["enquiry", "pending"].includes(b.status)) {
              next[b.id] = b.totalDealAmount;
            }
          }
          return next;
        });
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone);
      void loadData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading, loadData]);

  async function updateBooking(booking: BookingRecord, status: BookingStatus) {
    const canEditAmount = ["enquiry", "pending"].includes(booking.status);
    const dealAmount = canEditAmount
      ? dealInputs[booking.id] ?? booking.totalDealAmount
      : booking.totalDealAmount;

    if (canEditAmount && status === "accepted" && dealAmount < 500) {
      setBannerMsg("Agreed deal amount must be at least ₹500 to accept.");
      return;
    }

    if (status === "accepted") {
      const preview = calculateCommission(dealAmount);
      if (
        !window.confirm(
          `Accept ${booking.bookingCode} at ${formatINR(preview.totalDealAmount)}?\nSNVIBE 2% fee: ${formatINR(preview.commissionAmount)}\nYour Net: ${formatINR(preview.providerNetAmount)}`
        )
      ) {
        return;
      }
    } else if (status === "rejected") {
      if (!window.confirm(`Reject request ${booking.bookingCode}?`)) {
        return;
      }
    }

    const res = await fetch(`/api/bookings/${booking.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        totalDealAmount: canEditAmount ? dealAmount : undefined,
      }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    setBannerMsg(data.message || data.error || "Booking updated.");
    await loadData(true);
  }

  async function saveProviderPatch(
    payload: Partial<ProviderRecord>,
    msg: string
  ): Promise<boolean> {
    if (!provider) return false;
    const res = await fetch(`/api/providers/${provider.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { provider?: ProviderRecord; error?: string };
    if (res.ok && data.provider) {
      setProvider(data.provider);
      setServices(data.provider.availableServices);
      setBannerMsg(msg);
      return true;
    } else {
      setBannerMsg(data.error || "Update failed.");
      return false;
    }
  }

  async function handleUploadPortfolio(e: React.ChangeEvent<HTMLInputElement>) {
    if (!provider || !e.target.files?.length) return;
    setUploading(true);
    try {
      const nextUrls: string[] = [...provider.portfolioImages];
      for (const file of Array.from(e.target.files)) {
        if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error("Only JPG, PNG, and WebP images are allowed.");
        }
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`"${file.name}" exceeds the 5 MB size limit.`);
        }
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok) throw new Error(data.error || "Upload failed");
        if (data.url) nextUrls.push(data.url);
      }
      await saveProviderPatch(
        { portfolioImages: nextUrls },
        "Portfolio photos uploaded!"
      );
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    if (!newSrvTitle.trim()) return;
    const parsedPrice = Number(newSrvPrice);
    const updated: ProviderServicePackage[] = [
      ...services,
      {
        id: `srv-${Date.now()}`,
        title: newSrvTitle.trim(),
        description: newSrvDesc.trim() || "Custom service package",
        price: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 15000,
        unit: newSrvUnit.trim() || "per event",
      },
    ];
    const ok = await saveProviderPatch(
      { availableServices: updated },
      "Service package added!"
    );
    if (ok) {
      setNewSrvTitle("");
      setNewSrvDesc("");
    }
  }

  async function handleRemoveService(id: string) {
    if (!window.confirm("Remove this service package?")) return;
    const updated = services.filter((s) => s.id !== id);
    await saveProviderPatch({ availableServices: updated }, "Service package removed.");
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        phone,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    setBannerMsg(data.message || data.error || "Saved.");
    if (res.ok) {
      setCurrentPassword("");
      setNewPassword("");
      await refreshUser();
    }
  }

  if (authLoading || loading) {
    return (
      <div className="snvora-container py-16 text-center text-sm text-slate-500">
        Loading Provider Dashboard...
      </div>
    );
  }

  if (!user || user.role !== "provider" || !provider) {
    return (
      <div className="snvora-container py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-plum-950">
          Service Provider Dashboard
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with your Provider account to manage enquiries, portfolios, and
          2% commission deal tracking.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/provider/login" className="snvora-btn-primary">
            Provider Login
          </Link>
          <Link href="/become-a-provider" className="snvora-btn-outline">
            Register Business
          </Link>
        </div>
      </div>
    );
  }

  const activeRequests = bookings.filter(
    (b) => !["completed", "rejected", "cancelled"].includes(b.status)
  );
  const pastBookings = bookings.filter((b) =>
    ["completed", "rejected", "cancelled"].includes(b.status)
  );

  const activeCommissions = commissions.filter((c) => c.dealStatus !== "cancelled");
  const grossDeals = activeCommissions.reduce((s, c) => s + c.totalDealAmount, 0);
  const totalCommission = activeCommissions.reduce((s, c) => s + c.commissionAmount, 0);
  const totalNetEarnings = activeCommissions.reduce((s, c) => s + c.providerNetAmount, 0);

  return (
    <div className="bg-lavender-50/40 pb-20">
      {/* Header */}
      <section className="bg-royal-gradient py-10 text-white">
        <div className="snvora-container flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-widest text-gold-300">
                Provider Studio
              </span>
              <span
                className={`rounded-full px-3 py-0.5 text-[11px] font-bold uppercase ${
                  provider.approvalStatus === "approved"
                    ? "bg-emerald-500/20 text-emerald-200"
                    : provider.approvalStatus === "pending"
                      ? "bg-amber-500/20 text-amber-200"
                      : "bg-rose-500/20 text-rose-200"
                }`}
              >
                {provider.approvalStatus === "approved"
                  ? "Verified Listing"
                  : provider.approvalStatus === "pending"
                    ? "Pending Admin Verification"
                    : "Listing Rejected"}
              </span>
            </div>
            <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">
              {provider.businessName}
            </h1>
            <p className="mt-1 text-xs text-lavender-100/85 sm:text-sm">
              {provider.categoryName} • {provider.city} • {provider.ratingAvg.toFixed(1)}★ ({provider.reviewCount} reviews)
            </p>
          </div>
          {provider.approvalStatus === "approved" && (
            <Link
              href={`/providers/${provider.id}`}
              className="snvora-btn-gold self-start sm:self-auto"
            >
              View Public Profile
            </Link>
          )}
        </div>
      </section>

      <div className="snvora-container mt-8">
        {provider.approvalStatus === "pending" && (
          <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            Your business profile is currently <strong>pending admin approval</strong>.
            You can upload portfolio images and configure packages right now; once
            approved by SNVIBE Admin, customers can discover and book you.
          </div>
        )}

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

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Active Enquiries &amp; Requests
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-plum-950">
              {activeRequests.length}
            </p>
          </div>
          <div className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Agreed Deal Value
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-plum-950">
              {formatINR(grossDeals)}
            </p>
          </div>
          <div className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              SNVIBE Commission (2%)
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-plum-800">
              {formatINR(totalCommission)}
            </p>
          </div>
          <div className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Your Net Earnings
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-emerald-700">
              {formatINR(totalNetEarnings)}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-8 flex flex-wrap gap-2 border-b border-lavender-200 pb-4">
          {[
            { id: "requests", label: `Enquiries & Requests (${activeRequests.length})`, icon: Inbox },
            { id: "earnings", label: "Earnings & 2% Commission", icon: BadgeIndianRupee },
            { id: "portfolio", label: "Upload Portfolio", icon: ImagePlus },
            { id: "services", label: "Manage Services", icon: Layers },
            { id: "profile", label: "Edit Business Profile", icon: Briefcase },
            { id: "history", label: `Booking History (${pastBookings.length})`, icon: CalendarCheck2 },
            { id: "reviews", label: `Reviews (${reviews.length})`, icon: Star },
            { id: "settings", label: "Account Settings", icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as ProviderTab)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                  tab === t.id
                    ? "bg-plum-800 text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-lavender-100 hover:text-plum-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Requests Tab */}
        {tab === "requests" && (
          <div className="mt-6 space-y-5">
            {activeRequests.length === 0 ? (
              <div className="rounded-2xl border border-lavender-200 bg-white p-10 text-center text-sm text-slate-500">
                No active enquiries or booking requests right now.
              </div>
            ) : (
              activeRequests.map((bkg) => {
                const currentDeal = dealInputs[bkg.id] ?? bkg.totalDealAmount;
                const preview = calculateCommission(currentDeal);
                return (
                  <div
                    key={bkg.id}
                    className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card"
                  >
                    <div className="grid gap-6 lg:grid-cols-12">
                      <div className="space-y-2 lg:col-span-7">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-plum-700">
                            {bkg.bookingCode}
                          </span>
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-800">
                            {bkg.status}
                          </span>
                          <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-[11px] font-semibold text-plum-900">
                            {bkg.requestType === "enquiry" ? "Customer Enquiry" : "Booking Request"}
                          </span>
                        </div>
                        <h3 className="font-display text-2xl font-bold text-plum-950">
                          {bkg.customerName} — {bkg.serviceName}
                        </h3>
                        <p className="text-xs text-slate-600">
                          Phone: <strong>{bkg.customerPhone}</strong> • Email:{" "}
                          {bkg.customerEmail}
                        </p>
                        <p className="text-xs text-slate-600">
                          Event: <strong>{bkg.eventType}</strong> on{" "}
                          <strong>{bkg.eventDate}</strong> in{" "}
                          <strong>{bkg.eventCity}</strong>
                          {bkg.guestCount ? ` • ${bkg.guestCount} guests` : ""}
                        </p>
                        {bkg.notes && (
                          <p className="rounded-xl bg-lavender-50 p-3 text-xs text-slate-700">
                            &ldquo;{bkg.notes}&rdquo;
                          </p>
                        )}
                      </div>

                      <div className="space-y-3 lg:col-span-5">
                        <div>
                          <label className="snvora-label">
                            Agreed Total Deal Amount (₹)
                          </label>
                          {["enquiry", "pending"].includes(bkg.status) ? (
                            <input
                              type="number"
                              min={500}
                              value={currentDeal}
                              onChange={(e) =>
                                setDealInputs((prev) => ({
                                  ...prev,
                                  [bkg.id]: Number(e.target.value) || 0,
                                }))
                              }
                              className="snvora-input"
                            />
                          ) : (
                            <div className="rounded-xl border border-lavender-200 bg-lavender-50 px-3 py-2 text-sm font-bold text-plum-950">
                              {formatINR(bkg.totalDealAmount)}{" "}
                              <span className="text-[11px] font-normal text-slate-500">
                                (Locked after acceptance)
                              </span>
                            </div>
                          )}
                        </div>

                        <CommissionBreakdownCard
                          totalDealAmount={preview.totalDealAmount}
                          compact
                        />

                        <div className="flex flex-wrap gap-2 pt-1">
                          {(bkg.status === "enquiry" || bkg.status === "pending") && (
                            <>
                              <button
                                type="button"
                                onClick={() => updateBooking(bkg, "accepted")}
                                className="inline-flex items-center gap-1.5 rounded-full bg-plum-800 px-4 py-2 text-xs font-semibold text-white hover:bg-plum-900"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Accept Deal</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => updateBooking(bkg, "rejected")}
                                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}
                          {bkg.status === "accepted" && (
                            <button
                              type="button"
                              onClick={() => updateBooking(bkg, "confirmed")}
                              className="inline-flex items-center gap-1.5 rounded-full bg-plum-800 px-4 py-2 text-xs font-semibold text-white hover:bg-plum-900"
                            >
                              Mark Confirmed
                            </button>
                          )}
                          {(bkg.status === "accepted" || bkg.status === "confirmed") && (
                            <button
                              type="button"
                              onClick={() => updateBooking(bkg, "completed")}
                              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                            >
                              Mark Completed
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Earnings & 2% Commission Ledger */}
        {tab === "earnings" && (
          <div className="mt-6 rounded-2xl border border-lavender-200 bg-white p-6 shadow-card">
            <h2 className="font-display text-2xl font-bold text-plum-950">
              Earnings &amp; 2% Commission Ledger
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Every accepted, confirmed, and completed deal records SNVIBE&apos;s 2%
              commission on the total agreed deal amount.
            </p>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-lavender-200 whitespace-nowrap text-xs uppercase text-slate-500">
                    <th className="py-3 pr-4">Booking</th>
                    <th className="py-3 pr-4">Customer</th>
                    <th className="py-3 pr-4">Total Deal</th>
                    <th className="py-3 pr-4">SNVIBE (2%)</th>
                    <th className="py-3 pr-4">Net Payable</th>
                    <th className="py-3 pr-4">Deal Status</th>
                    <th className="py-3">Settlement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-lavender-100">
                  {commissions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No commission records yet. Accept a booking request to track deals.
                      </td>
                    </tr>
                  ) : (
                    commissions.map((com) => (
                      <tr key={com.id} className="whitespace-nowrap">
                        <td className="py-3 pr-4 font-semibold text-plum-900">
                          {com.bookingCode}
                        </td>
                        <td className="py-3 pr-4">{com.customerName}</td>
                        <td className="py-3 pr-4 font-semibold">
                          {formatINR(com.totalDealAmount)}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-plum-800">
                          − {formatINR(com.commissionAmount)}
                        </td>
                        <td className="py-3 pr-4 font-bold text-emerald-700">
                          {formatINR(com.providerNetAmount)}
                        </td>
                        <td className="py-3 pr-4 capitalize">{com.dealStatus}</td>
                        <td className="py-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              com.settlementStatus === "settled"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {com.settlementStatus}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Portfolio Upload */}
        {tab === "portfolio" && (
          <div className="mt-6 rounded-2xl border border-lavender-200 bg-white p-6 shadow-card">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-2xl font-bold text-plum-950">
                  Portfolio Gallery
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Showcase your best events. First photo can be set as your profile cover.
                </p>
              </div>
              <label className="snvora-btn-primary cursor-pointer">
                <UploadCloud className="h-4 w-4" />
                <span>{uploading ? "Uploading..." : "Upload New Photos"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleUploadPortfolio}
                  className="hidden"
                />
              </label>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {provider.portfolioImages.map((img, idx) => (
                <div
                  key={`${img}-${idx}`}
                  className="overflow-hidden rounded-2xl border border-lavender-200 bg-lavender-50"
                >
                  <img
                    src={img}
                    alt={`Portfolio ${idx + 1}`}
                    className="h-48 w-full object-cover"
                  />
                  <div className="flex items-center justify-between bg-white px-3 py-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        saveProviderPatch(
                          { coverImage: img },
                          "Profile cover photo updated!"
                        )
                      }
                      className="font-semibold text-plum-800 hover:underline"
                    >
                      Set as Cover
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!window.confirm("Remove this photo from your portfolio?")) {
                          return;
                        }
                        const remaining = provider.portfolioImages.filter(
                          (_, i) => i !== idx
                        );
                        void saveProviderPatch(
                          { portfolioImages: remaining },
                          "Photo removed from portfolio."
                        );
                      }}
                      className="inline-flex items-center gap-1 text-rose-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Manage Services */}
        {tab === "services" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              {services.map((srv) => (
                <div
                  key={srv.id}
                  className="flex items-center justify-between rounded-2xl border border-lavender-200 bg-white p-5 shadow-card"
                >
                  <div>
                    <h3 className="font-semibold text-plum-950">{srv.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">{srv.description}</p>
                    <p className="mt-2 text-sm font-bold text-plum-900">
                      {formatINR(srv.price)}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        ({srv.unit})
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveService(srv.id)}
                    className="rounded-full p-2 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddService}
              className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card lg:col-span-5"
            >
              <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-plum-950">
                <Plus className="h-5 w-5 text-plum-700" />
                <span>Add Service Package</span>
              </h3>
              <div className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Package Title"
                  value={newSrvTitle}
                  onChange={(e) => setNewSrvTitle(e.target.value)}
                  className="snvora-input"
                />
                <textarea
                  rows={3}
                  placeholder="What's included in this package?"
                  value={newSrvDesc}
                  onChange={(e) => setNewSrvDesc(e.target.value)}
                  className="snvora-input"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    required
                    placeholder="Price (₹)"
                    value={newSrvPrice}
                    onChange={(e) => setNewSrvPrice(e.target.value)}
                    className="snvora-input"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Unit (e.g., per event)"
                    value={newSrvUnit}
                    onChange={(e) => setNewSrvUnit(e.target.value)}
                    className="snvora-input"
                  />
                </div>
                <button type="submit" className="snvora-btn-primary w-full">
                  Add Package
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Edit Business Profile */}
        {tab === "profile" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void saveProviderPatch(
                {
                  businessName,
                  city,
                  address,
                  description,
                  yearsExperience,
                  startingPrice,
                  isAvailable,
                },
                "Business profile updated!"
              );
            }}
            className="mt-6 max-w-2xl rounded-2xl border border-lavender-200 bg-white p-6 shadow-card"
          >
            <h2 className="font-display text-2xl font-bold text-plum-950">
              Edit Business Profile
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="snvora-label">Business Name</label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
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
              <div>
                <label className="snvora-label">Starting Price (₹)</label>
                <input
                  type="number"
                  required
                  value={startingPrice}
                  onChange={(e) => setStartingPrice(Number(e.target.value))}
                  className="snvora-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="snvora-label">Complete Address</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="snvora-input"
                />
              </div>
              <div>
                <label className="snvora-label">Years Experience</label>
                <input
                  type="number"
                  required
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(Number(e.target.value))}
                  className="snvora-input"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-plum-950">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                    className="h-4 w-4 rounded text-plum-800"
                  />
                  <span>Currently Accepting Bookings</span>
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="snvora-label">Business Description</label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="snvora-input"
                />
              </div>
            </div>
            <button type="submit" className="snvora-btn-primary mt-5">
              Save Business Profile
            </button>
          </form>
        )}

        {/* History */}
        {tab === "history" && (
          <div className="mt-6 space-y-4">
            {pastBookings.length === 0 ? (
              <div className="rounded-2xl border border-lavender-200 bg-white p-10 text-center text-sm text-slate-500">
                No completed or closed bookings yet.
              </div>
            ) : (
              pastBookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-lavender-200 bg-white p-5 shadow-card sm:flex-row sm:items-center"
                >
                  <div>
                    <span className="text-xs font-bold text-plum-700">
                      {b.bookingCode} • {b.status.toUpperCase()}
                    </span>
                    <h3 className="font-display text-xl font-bold text-plum-950">
                      {b.customerName} — {b.serviceName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {b.eventDate} • {b.eventCity}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-sm font-bold text-plum-950">
                      Deal: {formatINR(b.totalDealAmount)}
                    </p>
                    {b.status === "completed" ? (
                      <p className="text-xs text-emerald-700">
                        Net: {formatINR(b.providerNetAmount)} (after 2% fee)
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 capitalize">
                        Closed ({b.status}) — No fee charged
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Reviews */}
        {tab === "reviews" && (
          <div className="mt-6 space-y-4">
            {reviews.length === 0 ? (
              <div className="rounded-2xl border border-lavender-200 bg-white p-10 text-center text-sm text-slate-500">
                No customer reviews received yet.
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-plum-950">{rev.customerName}</p>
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
            onSubmit={handleSaveAccount}
            className="mt-6 max-w-xl rounded-2xl border border-lavender-200 bg-white p-6 shadow-card"
          >
            <h2 className="font-display text-2xl font-bold text-plum-950">
              Account Credentials &amp; Contact
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <label className="snvora-label">Owner Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="snvora-input"
                />
              </div>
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
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  className="snvora-input"
                />
              </div>
              <button type="submit" className="snvora-btn-primary">
                Save Account Settings
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
