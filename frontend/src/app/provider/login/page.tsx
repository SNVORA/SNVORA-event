"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, Lock, Mail } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export default function ProviderLoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, expectedRole: "provider" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to sign in.");
      } else {
        await refreshUser();
        router.push("/dashboard/provider");
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-lavender-50/50 py-16">
      <div className="snvora-container">
        <div className="mx-auto max-w-md rounded-3xl border border-lavender-200 bg-white p-8 shadow-card-hover">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-plum-900 px-3 py-1 text-xs font-semibold text-gold-300">
            <Briefcase className="h-3.5 w-3.5" />
            <span>Service Provider Portal</span>
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold text-plum-950">
            Provider Login
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage enquiries, booking requests, portfolio photos, and your 2%
            commission deal history.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="snvora-label">Business Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="partner@yourbusiness.in"
                  className="snvora-input pl-9"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="snvora-label">Password</label>
                <Link
                  href="/forgot-password"
                  className="mb-1.5 text-xs font-semibold text-plum-800 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="snvora-input pl-9"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="snvora-btn-primary w-full py-3"
            >
              {loading ? "Signing in..." : "Sign In to Provider Dashboard"}
            </button>
          </form>

          {process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true" &&
            process.env.NODE_ENV !== "production" && (
              <div className="mt-5 rounded-xl bg-lavender-50 p-3 text-xs text-slate-600">
                Demo Provider:{" "}
                <button
                  type="button"
                  onClick={() => {
                    setEmail("velvetpetals@snvora.in");
                    setPassword("Provider@123");
                  }}
                  className="font-semibold text-plum-800 underline"
                >
                  Fill velvetpetals@snvora.in / Provider@123
                </button>
              </div>
            )}

          <p className="mt-5 text-center text-xs text-slate-600">
            New to SNVORA?{" "}
            <Link
              href="/become-a-provider"
              className="font-semibold text-plum-800 underline"
            >
              Register Your Business
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
