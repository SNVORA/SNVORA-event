import Link from "next/link";
import { CheckCircle2, Sparkles, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { dbGetCategories } from "@/lib/db/service";
import { ProviderRegistrationForm } from "@/components/ProviderRegistrationForm";

export const dynamic = "force-dynamic";

export default async function BecomeAProviderPage() {
  const categories = await dbGetCategories();

  return (
    <div className="bg-lavender-50/40 pb-20">
      {/* Hero Banner */}
      <section className="bg-royal-gradient py-16 text-white sm:py-20">
        <div className="snvora-container">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-white/10 px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Grow Your Business With SNVORA</span>
            </div>
            <h1 className="mt-4 font-display text-4xl font-bold leading-tight sm:text-6xl">
              Your Talent. Your Business. Our Platform.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-lavender-100/90 sm:text-lg">
              Showcase your portfolio to thousands of Indian families planning weddings,
              receptions, and celebrations — with zero upfront listing cost and a simple
              2% commission only when you close a deal.
            </p>
            <div className="mt-6 flex flex-wrap gap-4 text-sm">
              <Link
                href="/provider/login"
                className="rounded-full border border-white/30 bg-white/10 px-5 py-2.5 font-semibold text-white hover:bg-white/20"
              >
                Already a Provider? Sign In
              </Link>
            </div>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
              <Users className="h-6 w-6 text-gold-300" />
              <h3 className="mt-3 font-display text-xl font-bold">
                High-Intent Enquiries
              </h3>
              <p className="mt-1 text-xs text-lavender-100/85">
                Receive direct booking requests with event dates, city, and guest counts.
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
              <TrendingUp className="h-6 w-6 text-gold-300" />
              <h3 className="mt-3 font-display text-xl font-bold">
                Flat 2% Deal Commission
              </h3>
              <p className="mt-1 text-xs text-lavender-100/85">
                On a ₹50,000 deal, SNVORA takes just ₹1,000 and you keep ₹49,000.
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
              <ShieldCheck className="h-6 w-6 text-gold-300" />
              <h3 className="mt-3 font-display text-xl font-bold">
                Dedicated Deal Dashboard
              </h3>
              <p className="mt-1 text-xs text-lavender-100/85">
                Accept or decline requests, upload portfolios, and track commission history.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Registration Form */}
      <div className="snvora-container -mt-6 relative z-10">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <ProviderRegistrationForm categories={categories} />
          </div>
          <aside className="space-y-5 lg:col-span-4">
            <div className="rounded-3xl border border-lavender-200 bg-white p-6 shadow-card">
              <h3 className="font-display text-2xl font-bold text-plum-950">
                Why Providers Love SNVORA
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum-700" />
                  <span>Full portfolio gallery &amp; transparent package cards</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum-700" />
                  <span>Verified badge after quick admin review</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum-700" />
                  <span>Real-time booking status &amp; earnings tracking</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum-700" />
                  <span>Commission charged only on total agreed deals</span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
