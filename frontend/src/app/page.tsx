import Link from "next/link";
import {
  ArrowRight,
  BadgeIndianRupee,
  Building2,
  CheckCircle2,
  Layers,
  MessageSquareHeart,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { dbGetCategories, dbGetProviders } from "@/lib/db/service";
import { HeroSearch } from "@/components/HeroSearch";
import { HowItWorksSection } from "@/components/HowItWorksSection";
import { ProviderCard } from "@/components/ProviderCard";

// Cached for 60s; admin actions that change the catalog call revalidatePath.
export const revalidate = 60;

const WHY_CHOOSE_ITEMS = [
  {
    title: "Multiple Services Under One Roof",
    desc: "From heritage venues and royal catering to bridal makeup and mehndi artistry — plan every ritual in one place.",
    icon: Layers,
  },
  {
    title: "Easy Discovery of Professionals",
    desc: "Search instantly across Indian cities by category, starting budget, customer ratings, and live availability.",
    icon: SearchCheck,
  },
  {
    title: "Convenient Communication",
    desc: "Send direct booking enquiries or formal requests and track status updates without chasing scattered contacts.",
    icon: MessageSquareHeart,
  },
  {
    title: "Verified Professional Portfolios",
    desc: "Inspect real event photography, detailed service packages, and authentic reviews from past celebrations.",
    icon: ShieldCheck,
  },
  {
    title: "Transparent Deal Pricing",
    desc: "Clear starting packages and full deal visibility, backed by a flat 2% SNVIBE platform commission model.",
    icon: BadgeIndianRupee,
  },
  {
    title: "More Opportunities for Providers",
    desc: "Empowering talented event entrepreneurs across India to showcase their craft and win qualified bookings.",
    icon: TrendingUp,
  },
];

export default async function HomePage() {
  const [categories, featuredProviders] = await Promise.all([
    dbGetCategories(),
    dbGetProviders({ featuredOnly: true, limit: 6 }),
  ]);

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-plum-950 text-white">
        <div className="absolute inset-0">
          <img
            src="/images/hero-celebration.jpg"
            alt="Luxury Indian wedding celebration mandap and courtyard"
            className="h-full w-full object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-plum-950/95 via-plum-950/80 to-plum-900/55" />
          <div className="absolute inset-0 bg-gradient-to-t from-plum-950 via-transparent to-plum-950/40" />
        </div>

        <div className="snvora-container relative z-10 py-20 sm:py-28 lg:py-32">
          <div className="max-w-4xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-plum-900/75 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold-300 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-gold-400" />
              <span>Every Celebration, One Destination</span>
            </div>

            <h1 className="mt-6 font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-6xl lg:text-7xl">
              Make Every Celebration{" "}
              <span className="bg-gradient-to-r from-gold-300 via-gold-100 to-gold-400 bg-clip-text text-transparent">
                Extraordinary.
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-lavender-100/90 sm:text-xl">
              Discover talented event professionals and bring your celebrations to life
              with SNVIBE.
            </p>

            {/* Search Bar */}
            <HeroSearch categories={categories} />

            {/* Dual Hero CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link href="/services" className="snvora-btn-gold">
                <span>Explore Services</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/become-a-provider"
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                <Building2 className="h-4 w-4 text-gold-300" />
                <span>Become a Service Provider</span>
              </Link>
            </div>

            {/* Trust Metrics Bar */}
            <div className="mt-12 grid max-w-2xl grid-cols-3 gap-6 border-t border-white/15 pt-7">
              <div>
                <p className="font-display text-2xl font-bold text-gold-300 sm:text-3xl">
                  12+ Cities
                </p>
                <p className="mt-0.5 text-xs text-lavender-200/80">
                  Across India &amp; Expanding
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-gold-300 sm:text-3xl">
                  8+ Categories
                </p>
                <p className="mt-0.5 text-xs text-lavender-200/80">
                  Verified Event Specialists
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-gold-300 sm:text-3xl">
                  Flat 2%
                </p>
                <p className="mt-0.5 text-xs text-lavender-200/80">
                  Transparent Deal Commission
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* POPULAR SERVICES */}
      <section className="py-20">
        <div className="snvora-container">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-plum-700">
                Curated Categories
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
                Popular Services on SNVIBE
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
                Every professional you need for weddings, sangeets, receptions, milestone
                birthdays, and corporate galas.
              </p>
            </div>
            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-plum-800 hover:text-plum-950"
            >
              <span>View All Services</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <article
                key={cat.id}
                className="snvora-card group flex flex-col overflow-hidden"
              >
                <div className="relative h-48 overflow-hidden bg-plum-950">
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-plum-950/70 via-transparent to-transparent" />
                  <h3 className="absolute bottom-3.5 left-4 font-display text-2xl font-bold text-white">
                    {cat.name}
                  </h3>
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <p className="text-sm leading-relaxed text-slate-600">
                    {cat.description}
                  </p>
                  <div className="mt-5">
                    <Link
                      href={`/services/${cat.slug}`}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-plum-800/20 bg-lavender-50 px-4 py-2.5 text-xs font-semibold text-plum-900 transition group-hover:bg-plum-800 group-hover:text-white"
                    >
                      <span>Explore {cat.name}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* HOW SNVIBE WORKS */}
      <HowItWorksSection />

      {/* FEATURED SERVICE PROVIDERS */}
      <section className="py-20">
        <div className="snvora-container">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-plum-700">
                Handpicked Talent
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
                Featured Service Providers
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
                Explore verified portfolios, transparent starting packages, and genuine
                customer reviews across India.
              </p>
            </div>
            <Link
              href="/services"
              className="snvora-btn-outline !px-5 !py-2.5 text-xs"
            >
              <span>Browse All Professionals</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featuredProviders.map((provider) => (
              <ProviderCard key={provider.id} provider={provider} />
            ))}
          </div>
        </div>
      </section>

      {/* GROW YOUR BUSINESS BANNER */}
      <section className="bg-royal-gradient py-16 text-white">
        <div className="snvora-container">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-gold-300">
                Grow Your Business With SNVIBE
              </span>
              <h2 className="mt-4 font-display text-3xl font-bold sm:text-5xl">
                Your Talent. Your Business. Our Platform.
              </h2>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-lavender-100/90 sm:text-base">
                Join India&apos;s curated marketplace built to help caterers, decorators,
                photographers, makeup &amp; mehndi artists, DJs, planners, and venues
                showcase their best work and convert genuine celebration enquiries.
              </p>
              <ul className="mt-6 grid gap-2.5 text-sm text-lavender-100 sm:grid-cols-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-gold-300" />
                  <span>Showcase high-res portfolios &amp; packages</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-gold-300" />
                  <span>Only 2% commission on completed deals</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-gold-300" />
                  <span>Dedicated booking &amp; earnings dashboard</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-gold-300" />
                  <span>Zero upfront listing fees to start</span>
                </li>
              </ul>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link href="/become-a-provider" className="snvora-btn-gold">
                  <span>Become a Service Provider</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/provider/login"
                  className="inline-flex items-center rounded-full border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Provider Login
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-gold-400/35 bg-plum-950/75 p-6 shadow-2xl backdrop-blur">
                <p className="text-xs font-bold uppercase tracking-widest text-gold-300">
                  Transparent 2% Commission Example
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-white">
                  Built for Provider Prosperity
                </h3>
                <div className="mt-5 space-y-3 rounded-2xl bg-white/5 p-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-lavender-200">Agreed Customer Deal</span>
                    <span className="font-bold text-white">₹50,000</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-lavender-200">SNVIBE Commission (2%)</span>
                    <span className="font-semibold text-gold-300">− ₹1,000</span>
                  </div>
                  <div className="flex justify-between border-t border-white/15 pt-3 text-base font-bold">
                    <span className="text-white">Provider Net Earnings</span>
                    <span className="text-emerald-300">₹49,000</span>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-lavender-200/80">
                  Commission is calculated solely on the agreed total deal value when a
                  successful deal is booked through SNVIBE.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WHY CHOOSE SNVIBE */}
      <section className="py-20">
        <div className="snvora-container">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-plum-700">
              The SNVIBE Advantage
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
              Why Choose SNVIBE?
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Designed from the ground up to remove the chaos of Indian event planning
              while elevating trustworthy professionals.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_CHOOSE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-lavender-200 bg-white p-6 shadow-card transition hover:-translate-y-1 hover:border-plum-700/30"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lavender-100 text-plum-800">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 font-display text-xl font-bold text-plum-950">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="pb-20">
        <div className="snvora-container">
          <div className="relative overflow-hidden rounded-3xl bg-plum-950 px-6 py-14 text-center text-white shadow-2xl sm:px-12 sm:py-16">
            <div className="absolute -left-24 -top-24 h-64 w-64 rounded-full bg-plum-700/30 blur-3xl" />
            <div className="absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-gold-400/20 blur-3xl" />
            <div className="relative z-10 mx-auto max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold-300">
                SNVIBE • Every Celebration, One Destination
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold sm:text-5xl">
                Your Celebration Deserves the Best.
              </h2>
              <p className="mt-4 text-sm text-lavender-100/85 sm:text-base">
                Start exploring curated event professionals across India and request
                custom proposals in minutes.
              </p>
              <div className="mt-8 flex justify-center">
                <Link href="/services" className="snvora-btn-gold !px-8 !py-3.5 text-base">
                  <span>Find Your Perfect Service</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
