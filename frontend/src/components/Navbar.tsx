"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Menu, X, Search, User, LogOut, LayoutDashboard } from "lucide-react";
import { SnvoraLogo } from "./SnvoraLogo";
import { useAuth } from "./AuthProvider";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Explore Services" },
  { href: "/become-a-provider", label: "Become a Provider" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHref =
    user?.role === "admin"
      ? "/dashboard/admin"
      : user?.role === "provider"
        ? "/dashboard/provider"
        : "/dashboard/customer";

  async function handleLogout() {
    await logout();
    setMobileOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 border-b border-lavender-200/80 bg-white/95 backdrop-blur-md">
      <div className="snvora-container flex h-[72px] items-center justify-between py-3">
        <Link href="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
          <SnvoraLogo />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-7 lg:flex">
          {navLinks.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium transition-colors ${
                  active
                    ? "text-plum-800 underline decoration-gold-400 decoration-2 underline-offset-8"
                    : "text-slate-600 hover:text-plum-800"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-3 lg:flex">
          {!loading && user ? (
            <>
              <Link
                href={dashboardHref}
                className="inline-flex items-center gap-2 rounded-full border border-lavender-200 bg-lavender-50 px-4 py-2 text-xs font-semibold text-plum-900 transition hover:bg-lavender-100"
              >
                <LayoutDashboard className="h-3.5 w-3.5 text-plum-700" />
                <span>{user.fullName.split(" ")[0]}&apos;s Dashboard</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-plum-900"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-plum-900 transition hover:bg-lavender-50"
            >
              <User className="h-4 w-4 text-plum-700" />
              <span>Login / Sign Up</span>
            </Link>
          )}

          <Link
            href="/services"
            className="snvora-btn-primary !px-5 !py-2.5 shadow-sm"
          >
            <Search className="h-4 w-4 text-gold-300" />
            <span>Find Services</span>
          </Link>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-xl border border-lavender-200 p-2 text-plum-900 lg:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-lavender-200 bg-white px-4 pb-6 pt-4 lg:hidden">
          <nav className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-lavender-50 hover:text-plum-900"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-lavender-100 pt-4">
            {user ? (
              <>
                <Link
                  href={dashboardHref}
                  onClick={() => setMobileOpen(false)}
                  className="snvora-btn-outline w-full justify-center"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Go to Dashboard ({user.role})</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-full border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="snvora-btn-outline w-full justify-center"
              >
                <User className="h-4 w-4" />
                <span>Login / Sign Up</span>
              </Link>
            )}

            <Link
              href="/services"
              onClick={() => setMobileOpen(false)}
              className="snvora-btn-primary w-full justify-center"
            >
              <Search className="h-4 w-4 text-gold-300" />
              <span>Find Services</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
