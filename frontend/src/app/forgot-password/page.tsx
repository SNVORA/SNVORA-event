"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, Sparkles } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to send reset email.");
      } else {
        setMessage(
          data.message ||
            "If an active account exists for that email, we sent a 30-minute reset link."
        );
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
          <div className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 px-3 py-1 text-xs font-semibold text-plum-800">
            <Sparkles className="h-3.5 w-3.5 text-gold-500" />
            <span>Account Recovery</span>
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold text-plum-950">
            Forgot Password
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Enter your account email and we will send a single-use reset link valid for 30 minutes.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="snvora-label">Email Address</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="snvora-input pl-9"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {message && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="snvora-btn-primary w-full py-3"
            >
              {loading ? "Sending..." : "Send 30-Minute Reset Link"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            Remembered your password?{" "}
            <Link href="/login" className="font-semibold text-plum-800 underline">
              Back to Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
