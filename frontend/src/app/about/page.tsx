import Link from "next/link";
import { ArrowRight, CheckCircle2, Globe2, HeartHandshake, ShieldCheck, Sparkles } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="bg-white pb-20">
      {/* Hero */}
      <section className="bg-royal-gradient py-16 text-white sm:py-24">
        <div className="snvora-container max-w-4xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-white/10 px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>About SNVORA</span>
          </div>
          <h1 className="mt-4 font-display text-4xl font-bold leading-tight sm:text-6xl">
            Every Celebration, One Destination.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-lavender-100/90 sm:text-lg">
            SNVORA was founded with a clear mission: to make planning weddings,
            festivals, milestone birthdays, and corporate gatherings across India
            effortless, transparent, and joyful — while empowering talented event
            professionals to grow sustainable businesses.
          </p>
        </div>
      </section>

      {/* Mission & Pillars */}
      <section className="snvora-container py-16">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-plum-700">
              Why We Exist
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
              Bringing India&apos;s Finest Event Professionals Together
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Families planning an Indian celebration traditionally spend months
              chasing scattered references for caterers, mandap decorators,
              photographers, makeup artists, mehndi artists, DJs, planners, and
              venues. SNVORA brings every specialist under one curated, trustworthy
              roof.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Starting with major Indian celebration hubs including Mumbai, Delhi NCR,
              Bengaluru, Jaipur, Udaipur, Hyderabad, and Pune, SNVORA is built to scale
              into Tier-2 and Tier-3 cities across India.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-lavender-200 bg-lavender-50/60 p-5">
              <HeartHandshake className="h-7 w-7 text-plum-800" />
              <h3 className="mt-3 font-display text-xl font-bold text-plum-950">
                Customer First
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Compare verified portfolios, starting prices, and real customer reviews
                before sending a single enquiry.
              </p>
            </div>
            <div className="rounded-2xl border border-lavender-200 bg-lavender-50/60 p-5">
              <ShieldCheck className="h-7 w-7 text-plum-800" />
              <h3 className="mt-3 font-display text-xl font-bold text-plum-950">
                Fair 2% Commission
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Providers pay a flat 2% commission strictly on total agreed deal value
                generated through SNVORA.
              </p>
            </div>
            <div className="rounded-2xl border border-lavender-200 bg-lavender-50/60 p-5">
              <Globe2 className="h-7 w-7 text-plum-800" />
              <h3 className="mt-3 font-display text-xl font-bold text-plum-950">
                Pan-India Expansion
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                City-wise discovery tailored to regional tastes, rituals, and budgets
                across India.
              </p>
            </div>
            <div className="rounded-2xl border border-lavender-200 bg-lavender-50/60 p-5">
              <CheckCircle2 className="h-7 w-7 text-plum-800" />
              <h3 className="mt-3 font-display text-xl font-bold text-plum-950">
                Verified Listings
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Every service provider registration undergoes manual admin verification
                before appearing publicly.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap gap-4">
          <Link href="/services" className="snvora-btn-primary">
            <span>Explore Services</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/become-a-provider" className="snvora-btn-outline">
            <span>Partner as a Provider</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
