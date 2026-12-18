"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeIndianRupee,
  BarChart3,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderKanban,
  LifeBuoy,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  BookingRecord,
  CategoryRecord,
  CommissionRecord,
  ProviderRecord,
  ReviewRecord,
  SafeUser,
  SupportTicketRecord,
} from "@/types";
import { formatINR } from "@/lib/commission";

interface AdminOverviewData {
  stats: {
    totalCustomers: number;
    totalProviders: number;
    approvedProviders: number;
    pendingProviders: number;
    totalBookings: number;
    successfulDeals: number;
    totalDealValue: number;
    totalCommissionRevenue: number;
    settledCommission: number;
    openTickets: number;
  };
  categoryStats: Array<{
    name: string;
    slug: string;
    providerCount: number;
    bookingCount: number;
  }>;
  customers: SafeUser[];
  providerUsers: SafeUser[];
  providers: ProviderRecord[];
  categories: CategoryRecord[];
  bookings: BookingRecord[];
  commissions: CommissionRecord[];
  reviews: ReviewRecord[];
  supportTickets: SupportTicketRecord[];
  razorpayStatus: {
    configured: boolean;
    mode: string;
  };
}

type AdminTab =
  | "overview"
  | "providers"
  | "commissions"
  | "bookings"
  | "categories"
  | "accounts"
  | "reviews"
  | "support"
  | "security";

export default function AdminDashboardPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [bannerMsg, setBannerMsg] = useState("");

  // New Category
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");

  // Admin Credentials State
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingSecurity, setSavingSecurity] = useState(false);

  const loadOverview = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as AdminOverviewData;
        setData(json);
      } else {
        setLoadError("Unable to load administrator overview. Please retry.");
      }
    } catch {
      setLoadError("Network error while loading administrator dashboard.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "admin") {
      setAdminName(user.fullName);
      setAdminEmail(user.email);
      setAdminPhone(user.phone);
      void loadOverview();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading, loadOverview]);

  async function handleUpdateAdminSecurity(e: React.FormEvent) {
    e.preventDefault();
    setSavingSecurity(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: adminName,
          email: adminEmail,
          phone: adminPhone,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      setBannerMsg(json.message || json.error || "Admin security updated.");
      if (res.ok) {
        setCurrentPassword("");
        setNewPassword("");
        await refreshUser();
      }
    } finally {
      setSavingSecurity(false);
    }
  }

  async function runAction(
    payload: Record<string, unknown>,
    confirmText?: string
  ) {
    if (actionBusy) return;
    if (confirmText && !window.confirm(confirmText)) return;
    setActionBusy(true);
    try {
      const res = await fetch("/api/admin/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      setBannerMsg(json.message || json.error || "Action completed.");
      await loadOverview(true);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    await runAction({
      action: "add_category",
      categoryName: catName,
      categoryDescription: catDesc,
    });
    setCatName("");
    setCatDesc("");
  }

  if (authLoading || loading) {
    return (
      <div className="snvora-container py-16 text-center text-sm text-slate-500">
        Loading Administrator Console...
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="snvora-container py-20 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-plum-800" />
        <h1 className="mt-3 font-display text-3xl font-bold text-plum-950">
          Administrator Access Required
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Please sign in with an SNVIBE Admin account to access platform governance,
          provider approvals, and 2% commission analytics.
        </p>
        <Link href="/login?redirect=/dashboard/admin" className="snvora-btn-primary mt-6">
          Sign In as Admin
        </Link>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="snvora-container py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-plum-950">
          {loadError || "Unable to load admin data"}
        </h1>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="snvora-btn-primary mt-4"
        >
          Retry
        </button>
      </div>
    );
  }

  const maxCatCount = Math.max(
    1,
    ...data.categoryStats.map((c) => c.providerCount + c.bookingCount)
  );

  return (
    <div className="bg-lavender-50/40 pb-20">
      {/* Header */}
      <section className="bg-royal-gradient py-10 text-white">
        <div className="snvora-container flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-gold-300">
              SNVIBE Command Center
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">
              Administrator Dashboard
            </h1>
            <p className="mt-1 text-xs text-lavender-100/85 sm:text-sm">
              Marketplace governance, 2% commission revenue ledger, and user support.
            </p>
          </div>
          <div className="rounded-2xl border border-gold-400/35 bg-plum-950/70 px-4 py-2.5 text-xs">
            <span className="text-lavender-200">Razorpay Gateway: </span>
            <span className="font-bold text-gold-300">
              {data.razorpayStatus.configured
                ? "Configured"
                : "Awaiting Gateway Activation"}
            </span>
          </div>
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

        {/* Executive KPI Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card">
            <p className="text-xs font-semibold uppercase text-slate-400">
              Total Customers
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-plum-950">
              {data.stats.totalCustomers}
            </p>
          </div>
          <div className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card">
            <p className="text-xs font-semibold uppercase text-slate-400">
              Service Providers
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-plum-950">
              {data.stats.totalProviders}{" "}
              <span className="text-xs font-semibold text-amber-700">
                ({data.stats.pendingProviders} pending)
              </span>
            </p>
          </div>
          <div className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card">
            <p className="text-xs font-semibold uppercase text-slate-400">
              Successful Deal Volume
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-plum-950">
              {formatINR(data.stats.totalDealValue)}
            </p>
            <p className="text-xs text-slate-500">
              {data.stats.successfulDeals} active/completed deals
            </p>
          </div>
          <div className="rounded-2xl border border-gold-400/50 bg-gradient-to-br from-white to-gold-50/50 p-5 shadow-card">
            <p className="text-xs font-semibold uppercase text-plum-800">
              Platform Revenue (2%)
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-emerald-700">
              {formatINR(data.stats.totalCommissionRevenue)}
            </p>
            <p className="text-xs text-slate-600">
              Settled: {formatINR(data.stats.settledCommission)}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-8 flex flex-wrap gap-2 border-b border-lavender-200 pb-4">
          {[
            { id: "overview", label: "Analytics & Charts", icon: BarChart3 },
            { id: "providers", label: `Providers (${data.providers.length})`, icon: Building2 },
            { id: "commissions", label: `2% Commissions (${data.commissions.length})`, icon: BadgeIndianRupee },
            { id: "bookings", label: `Bookings (${data.bookings.length})`, icon: CalendarCheck2 },
            { id: "categories", label: `Categories (${data.categories.length})`, icon: FolderKanban },
            { id: "accounts", label: "User Accounts", icon: Users },
            { id: "reviews", label: `Reviews (${data.reviews.length})`, icon: Star },
            { id: "support", label: `Support (${data.stats.openTickets} open)`, icon: LifeBuoy },
            { id: "security", label: "Admin Login & Security", icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as AdminTab)}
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

        {/* Overview & Charts */}
        {tab === "overview" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card lg:col-span-7">
              <h2 className="font-display text-2xl font-bold text-plum-950">
                Category Supply &amp; Booking Demand
              </h2>
              <div className="mt-5 space-y-4">
                {data.categoryStats.map((cat) => {
                  const total = cat.providerCount + cat.bookingCount;
                  const widthPct = Math.round((total / maxCatCount) * 100);
                  return (
                    <div key={cat.slug}>
                      <div className="flex justify-between text-xs font-semibold text-slate-700">
                        <span>{cat.name}</span>
                        <span>
                          {cat.providerCount} providers • {cat.bookingCount} bookings
                        </span>
                      </div>
                      <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-lavender-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-plum-800 to-gold-400 transition-all duration-500"
                          style={{ width: `${Math.max(8, widthPct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card lg:col-span-5">
              <h2 className="font-display text-2xl font-bold text-plum-950">
                2% Commission Revenue Summary
              </h2>
              <div className="mt-5 space-y-4 text-sm">
                <div className="rounded-xl bg-lavender-50 p-4">
                  <p className="text-xs uppercase text-slate-500">
                    Gross Deal Value Across Platform
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold text-plum-950">
                    {formatINR(data.stats.totalDealValue)}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-4">
                  <p className="text-xs uppercase text-emerald-800">
                    Total SNVIBE 2% Commission Earned
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold text-emerald-700">
                    {formatINR(data.stats.totalCommissionRevenue)}
                  </p>
                </div>
                <div className="rounded-xl border border-lavender-200 p-4 text-xs text-slate-600">
                  Pending Commission Settlement:{" "}
                  <strong className="text-plum-950">
                    {formatINR(
                      data.stats.totalCommissionRevenue - data.stats.settledCommission
                    )}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Providers Approval & Featured */}
        {tab === "providers" && (
          <div className="mt-6 space-y-4">
            {data.providers.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-lavender-200 bg-white p-5 shadow-card sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={p.profileImage}
                    alt={p.businessName}
                    className="h-16 w-16 rounded-xl object-cover"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-bold text-plum-950">
                        {p.businessName}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          p.approvalStatus === "approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : p.approvalStatus === "pending"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {p.approvalStatus}
                      </span>
                      {p.isFeatured && (
                        <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-[11px] font-bold text-plum-950">
                          Featured
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">
                      {p.ownerName} • {p.categoryName} • {p.city} • Starting{" "}
                      {formatINR(p.startingPrice)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {p.approvalStatus !== "approved" && (
                    <button
                      type="button"
                      onClick={() =>
                        runAction({
                          action: "provider_approval",
                          providerId: p.id,
                          approvalStatus: "approved",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </button>
                  )}
                  {p.approvalStatus !== "rejected" && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        runAction(
                          {
                            action: "provider_approval",
                            providerId: p.id,
                            approvalStatus: "rejected",
                          },
                          `Reject provider "${p.businessName}"?`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      runAction({
                        action: "provider_featured",
                        providerId: p.id,
                        isFeatured: !p.isFeatured,
                      })
                    }
                    className="rounded-full border border-plum-800/20 px-3.5 py-1.5 text-xs font-semibold text-plum-900 hover:bg-lavender-100"
                  >
                    {p.isFeatured ? "Unfeature" : "Mark Featured"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Commissions Ledger */}
        {tab === "commissions" && (
          <div className="mt-6 rounded-2xl border border-lavender-200 bg-white p-6 shadow-card">
            <h2 className="font-display text-2xl font-bold text-plum-950">
              Platform 2% Commission Revenue Ledger
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-sm">
                <thead>
                  <tr className="border-b border-lavender-200 whitespace-nowrap text-xs uppercase text-slate-500">
                    <th className="py-3 pr-4">Booking</th>
                    <th className="py-3 pr-4">Provider</th>
                    <th className="py-3 pr-4">Customer</th>
                    <th className="py-3 pr-4">Deal Value</th>
                    <th className="py-3 pr-4">SNVIBE 2%</th>
                    <th className="py-3 pr-4">Provider Net</th>
                    <th className="py-3">Settlement Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-lavender-100">
                  {data.commissions.map((c) => (
                    <tr key={c.id} className="whitespace-nowrap">
                      <td className="py-3 pr-4 font-semibold">{c.bookingCode}</td>
                      <td className="py-3 pr-4">{c.providerBusinessName}</td>
                      <td className="py-3 pr-4">{c.customerName}</td>
                      <td className="py-3 pr-4 font-semibold">
                        {formatINR(c.totalDealAmount)}
                      </td>
                      <td className="py-3 pr-4 font-bold text-plum-800">
                        {formatINR(c.commissionAmount)}
                      </td>
                      <td className="py-3 pr-4 text-emerald-700">
                        {formatINR(c.providerNetAmount)}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-plum-900">
                            {c.settlementStatus}
                          </span>
                          {c.settlementStatus !== "settled" && c.dealStatus !== "cancelled" && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() =>
                                runAction(
                                  {
                                    action: "settle_commission",
                                    commissionId: c.id,
                                    settlementStatus: "settled",
                                  },
                                  `Mark commission for ${c.bookingCode} as settled?`
                                )
                              }
                              className="text-xs font-semibold text-emerald-700 underline disabled:opacity-50"
                            >
                              Mark Settled
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Bookings */}
        {tab === "bookings" && (
          <div className="mt-6 space-y-3">
            {data.bookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-lavender-200 bg-white p-5 shadow-card sm:flex-row sm:items-center"
              >
                <div>
                  <span className="text-xs font-bold text-plum-700">
                    {b.bookingCode} • {b.status.toUpperCase()}
                  </span>
                  <h3 className="font-display text-xl font-bold text-plum-950">
                    {b.customerName} → {b.providerBusinessName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {b.serviceName} • {b.eventDate} • {b.eventCity}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-sm font-bold text-plum-950">
                    Deal: {formatINR(b.totalDealAmount)}
                  </p>
                  <p className="text-xs text-plum-700">
                    2% Fee: {formatINR(b.commissionAmount)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Categories Management */}
        {tab === "categories" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8">
              {data.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-start justify-between rounded-2xl border border-lavender-200 bg-white p-4 shadow-card"
                >
                  <div>
                    <h3 className="font-display text-xl font-bold text-plum-950">
                      {cat.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">{cat.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      runAction(
                        { action: "delete_category", categoryId: cat.id },
                        `Delete category "${cat.name}"? Categories with assigned providers cannot be deleted.`
                      )
                    }
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-full disabled:opacity-50"
                    title="Delete category"
                    aria-label={`Delete category ${cat.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={handleAddCategory}
              className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card lg:col-span-4"
            >
              <h3 className="font-display text-2xl font-bold text-plum-950">
                Add New Category
              </h3>
              <div className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Category Name (e.g., Anchor & Emcee)"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="snvora-input"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Short description..."
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="snvora-input"
                />
                <button type="submit" className="snvora-btn-primary w-full">
                  Create Category
                </button>
              </div>
            </form>
          </div>
        )}

        {/* User Accounts */}
        {tab === "accounts" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card">
              <h2 className="font-display text-2xl font-bold text-plum-950">
                Customer Accounts ({data.customers.length})
              </h2>
              <div className="mt-4 space-y-3">
                {data.customers.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl border border-lavender-100 p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-plum-950">{c.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {c.email} • {c.city}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        runAction(
                          { action: "toggle_user_active", userId: c.id },
                          `${c.isActive ? "Suspend" : "Activate"} account for ${c.email}?`
                        )
                      }
                      className={`rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50 ${
                        c.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {c.isActive ? "Active (Suspend)" : "Suspended (Activate)"}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card">
              <h2 className="font-display text-2xl font-bold text-plum-950">
                Provider Accounts ({data.providerUsers.length})
              </h2>
              <div className="mt-4 space-y-3">
                {data.providerUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between rounded-xl border border-lavender-100 p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-plum-950">{u.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {u.email} • {u.city}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        runAction(
                          { action: "toggle_user_active", userId: u.id },
                          `${u.isActive ? "Suspend" : "Activate"} provider account for ${u.email}?`
                        )
                      }
                      className={`rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50 ${
                        u.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {u.isActive ? "Active (Suspend)" : "Suspended (Activate)"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Reviews Moderation */}
        {tab === "reviews" && (
          <div className="mt-6 space-y-3">
            {data.reviews.map((rev) => (
              <div
                key={rev.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-lavender-200 bg-white p-5 shadow-card sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-semibold text-plum-950">
                    {rev.customerName} → {rev.providerBusinessName} ({rev.rating}★)
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{rev.comment}</p>
                </div>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    runAction(
                      { action: "toggle_review", reviewId: rev.id },
                      `${rev.isVisible ? "Hide" : "Restore"} this review?`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-lavender-200 px-3.5 py-1.5 text-xs font-semibold text-plum-900 disabled:opacity-50"
                >
                  {rev.isVisible ? (
                    <>
                      <Eye className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Visible (Hide)</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5 text-rose-600" />
                      <span>Hidden (Restore)</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Support Tickets */}
        {tab === "support" && (
          <div className="mt-6 space-y-4">
            {data.supportTickets.map((tkt) => (
              <div
                key={tkt.id}
                className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-plum-900">
                        {tkt.category}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-800">
                        {tkt.status}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-xl font-bold text-plum-950">
                      {tkt.subject}
                    </h3>
                    <p className="text-xs text-slate-500">
                      From: {tkt.name} ({tkt.email}) {tkt.phone}
                    </p>
                    <p className="mt-2 text-sm text-slate-700">{tkt.message}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(["open", "in_progress", "resolved"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          runAction({
                            action: "update_ticket",
                            ticketId: tkt.id,
                            ticketStatus: st,
                          })
                        }
                        className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                          tkt.status === st
                            ? "bg-plum-800 text-white"
                            : "border border-lavender-200 text-slate-600 hover:bg-lavender-50"
                        }`}
                      >
                        {st.replace("_", " ")}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Admin Login & Security */}
        {tab === "security" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleUpdateAdminSecurity}
              className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card lg:col-span-7"
            >
              <h2 className="font-display text-2xl font-bold text-plum-950">
                Change Admin Login Email &amp; Password
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Update your administrator email and replace the default demo password
                before hiding the demo login buttons for public launch.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="snvora-label">Admin Display Name</label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="snvora-input"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="snvora-label">Admin Login Email</label>
                    <input
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="snvora-input"
                    />
                  </div>
                  <div>
                    <label className="snvora-label">Mobile Number</label>
                    <input
                      type="tel"
                      required
                      value={adminPhone}
                      onChange={(e) => setAdminPhone(e.target.value)}
                      className="snvora-input"
                    />
                  </div>
                </div>

                <div className="border-t border-lavender-100 pt-4">
                  <p className="mb-3 text-xs font-bold uppercase tracking-wider text-plum-900">
                    Set New Admin Password
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="snvora-label">Current Password (Required for Email/Password)</label>
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                        className="snvora-input"
                      />
                    </div>
                    <div>
                      <label className="snvora-label">New Strong Password</label>
                      <input
                        type="password"
                        minLength={10}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 10 characters"
                        className="snvora-input"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingSecurity}
                  className="snvora-btn-primary"
                >
                  {savingSecurity ? "Saving..." : "Save Admin Credentials"}
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-gold-400/40 bg-gradient-to-br from-lavender-50 via-white to-gold-50/40 p-6 shadow-card lg:col-span-5">
              <h3 className="font-display text-2xl font-bold text-plum-950">
                How to Log In as Admin Anytime
              </h3>
              <ol className="mt-4 list-decimal space-y-2.5 pl-4 text-sm text-slate-700">
                <li>
                  Open <strong>/login</strong> on your SNVIBE website.
                </li>
                <li>
                  Type your <strong>Admin Login Email</strong> and{" "}
                  <strong>Admin Password</strong> into the normal Login form.
                </li>
                <li>
                  Click <strong>Sign In to SNVIBE</strong> — the system automatically
                  detects your <code>admin</code> role and opens{" "}
                  <strong>/dashboard/admin</strong>!
                </li>
              </ol>
              <p className="mt-4 rounded-xl bg-white p-3 text-xs text-slate-600">
                Even after demo buttons are hidden, regular email + password login at{" "}
                <strong>/login</strong> always works for Admin, Providers, and Customers.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
