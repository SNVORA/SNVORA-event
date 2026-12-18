"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Mail, Sparkles } from "lucide-react";

function VerifyEmailInner() {
  const params = useSearchParams();
  const token = params.get("token") || "";

  const [verifying, setVerifying] = useState(Boolean(token));
  const [verifiedMsg, setVerifiedMsg] = useState("");
  const [verifyErr, setVerifyErr] = useState("");

  const [email, setEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMsg, setResendMsg] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = (await res.json()) as { message?: string; error?: string };
        if (!active) return;
        if (!res.ok) {
          setVerifyErr(data.error || "Verification link is invalid or expired.");
        } else {
          setVerifiedMsg(data.message || "Email verified!");
        }
      } catch {
        if (active) setVerifyErr("Network error while verifying email.");
      } finally {
        if (active) setVerifying(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleResend(e: React.FormEvent) {
    e.preventDefault();
    setResending(true);
    setResendMsg("");
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      setResendMsg(data.message || data.error || "Request processed.");
    } catch {
      setResendMsg("Network error. Please try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-lavender-200 bg-white p-8 shadow-card-hover">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 px-3 py-1 text-xs font-semibold text-plum-800">
        <Sparkles className="h-3.5 w-3.5 text-gold-500" />
        <span>Email Verification</span>
      </div>
      <h1 className="mt-3 font-display text-3xl font-bold text-plum-950">
        Verify Your SNVIBE Email
      </h1>

      {verifying && (
        <p className="mt-4 text-sm text-slate-600">Verifying your email link...</p>
      )}

      {verifiedMsg && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-4 w-4" />
            <span>Email Confirmed</span>
          </div>
          <p className="mt-1 text-xs">{verifiedMsg}</p>
          <Link href="/login" className="mt-3 inline-block text-xs font-bold underline">
            Continue to Login →
          </Link>
        </div>
      )}

      {verifyErr && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
          {verifyErr}
        </div>
      )}

      <form onSubmit={handleResend} className="mt-6 space-y-4 border-t border-lavender-100 pt-5">
        <p className="text-xs text-slate-600">
          Need a fresh verification link? Enter your account email below.
        </p>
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
        {resendMsg && (
          <div className="rounded-xl border border-lavender-200 bg-lavender-50 p-3 text-xs font-medium text-plum-900">
            {resendMsg}
          </div>
        )}
        <button
          type="submit"
          disabled={resending}
          className="snvora-btn-primary w-full py-3"
        >
          {resending ? "Sending..." : "Resend Verification Email"}
        </button>
      </form>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="bg-lavender-50/50 py-16">
      <div className="snvora-container">
        <Suspense
          fallback={
            <div className="text-center text-sm text-slate-500">Loading...</div>
          }
        >
          <VerifyEmailInner />
        </Suspense>
      </div>
    </div>
  );
}
