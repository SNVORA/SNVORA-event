"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lock, Mail, Sparkles, UserPlus } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { INDIAN_CITIES } from "@/lib/constants";

export function CustomerAuthPanel({
  initialMode = "login",
  redirectTo = "/dashboard/customer",
}: {
  initialMode?: "login" | "register";
  redirectTo?: string;
}) {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [mode, setMode] = useState<"login" | "register">(initialMode);

  // Login fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Register extra fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Mumbai");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { role: "customer", fullName, email, phone, password, city };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        user?: { role: string };
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
      } else {
        await refreshUser();
        if (data.user?.role === "admin") {
          router.push("/dashboard/admin");
        } else if (data.user?.role === "provider") {
          router.push("/dashboard/provider");
        } else {
          router.push(redirectTo);
        }
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string, demoPassword: string) {
    setMode("login");
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError("");
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-lavender-200 bg-white p-7 shadow-card-hover sm:p-8">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 px-3 py-1 text-xs font-semibold text-plum-800">
        <Sparkles className="h-3.5 w-3.5 text-gold-500" />
        <span>SNVORA Account</span>
      </div>

      <h1 className="mt-3 font-display text-3xl font-bold text-plum-950">
        {mode === "login" ? "Welcome Back" : "Create Customer Account"}
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        {mode === "login"
          ? "Sign in to manage bookings, saved providers, or your dashboard."
          : "Plan your celebrations with India's trusted event professionals."}
      </p>

      {/* Tabs */}
      <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-lavender-100/70 p-1">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError("");
          }}
          className={`rounded-lg py-2 text-xs font-semibold transition ${
            mode === "login" ? "bg-plum-800 text-white shadow-sm" : "text-plum-900"
          }`}
        >
          Login
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError("");
          }}
          className={`rounded-lg py-2 text-xs font-semibold transition ${
            mode === "register" ? "bg-plum-800 text-white shadow-sm" : "text-plum-900"
          }`}
        >
          Sign Up
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {mode === "register" && (
          <>
            <div>
              <label className="snvora-label">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Priya Nair"
                className="snvora-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="snvora-label">Mobile Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98..."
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
          </>
        )}

        <div>
          <label className="snvora-label">Email Address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="snvora-input pl-9"
            />
          </div>
        </div>

        <div>
          <label className="snvora-label">Password</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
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
          {loading ? (
            "Please wait..."
          ) : mode === "login" ? (
            "Sign In to SNVORA"
          ) : (
            <>
              <UserPlus className="h-4 w-4" />
              <span>Create Customer Account</span>
            </>
          )}
        </button>
      </form>

      {/* Demo Quick Access for Testing MVP (disable in production via NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false) */}
      {process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN !== "false" && (
        <div className="mt-6 rounded-2xl border border-lavender-200 bg-lavender-50/70 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-plum-900">
            Quick Demo Accounts (MVP Testing)
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillDemo("ananya@example.com", "Customer@123")}
              className="rounded-full border border-plum-800/20 bg-white px-3 py-1 text-[11px] font-semibold text-plum-900 hover:bg-plum-800 hover:text-white"
            >
              Customer Demo
            </button>
            <button
              type="button"
              onClick={() => fillDemo("velvetpetals@snvora.in", "Provider@123")}
              className="rounded-full border border-plum-800/20 bg-white px-3 py-1 text-[11px] font-semibold text-plum-900 hover:bg-plum-800 hover:text-white"
            >
              Provider Demo
            </button>
            <button
              type="button"
              onClick={() => fillDemo("admin@snvora.in", "Admin@123")}
              className="rounded-full border border-gold-500/40 bg-gold-50 px-3 py-1 text-[11px] font-semibold text-plum-950 hover:bg-gold-300"
            >
              Admin Demo
            </button>
          </div>
        </div>
      )}

      <div className="mt-5 border-t border-lavender-100 pt-4 text-center text-xs text-slate-600">
        Are you an event service professional?{" "}
        <Link
          href="/become-a-provider"
          className="font-semibold text-plum-800 underline hover:text-plum-950"
        >
          Register as a Provider
        </Link>{" "}
        or{" "}
        <Link
          href="/provider/login"
          className="font-semibold text-plum-800 underline hover:text-plum-950"
        >
          Provider Login
        </Link>
      </div>
    </div>
  );
}
