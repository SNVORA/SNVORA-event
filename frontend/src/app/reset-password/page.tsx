"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Lock, Sparkles } from "lucide-react";

function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to reset password.");
      } else {
        setMessage(data.message || "Password updated! Please sign in.");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-lavender-200 bg-white p-8 shadow-card-hover">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 px-3 py-1 text-xs font-semibold text-plum-800">
        <Sparkles className="h-3.5 w-3.5 text-gold-500" />
        <span>Set New Password</span>
      </div>
      <h1 className="mt-3 font-display text-3xl font-bold text-plum-950">
        Reset Password
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Choose a strong new password. All active sessions will be signed out.
      </p>

      {!token ? (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700">
          Reset token is missing. Please request a fresh link from{" "}
          <Link href="/forgot-password" className="font-bold underline">
            Forgot Password
          </Link>
          .
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="snvora-label">New Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="snvora-input pl-9"
              />
            </div>
          </div>
          <div>
            <label className="snvora-label">Confirm New Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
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
              {message}{" "}
              <Link href="/login" className="font-bold underline">
                Sign In →
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="snvora-btn-primary w-full py-3"
          >
            {loading ? "Updating..." : "Update Password"}
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="bg-lavender-50/50 py-16">
      <div className="snvora-container">
        <Suspense
          fallback={
            <div className="text-center text-sm text-slate-500">Loading...</div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
