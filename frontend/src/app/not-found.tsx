import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="snvora-container py-20 text-center">
      <div className="mx-auto max-w-md rounded-3xl border border-lavender-200 bg-white p-8 shadow-card">
        <p className="text-xs font-bold uppercase tracking-widest text-gold-600">
          404 • Page Not Found
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-plum-950">
          We couldn&apos;t find that celebration page
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The page or provider profile you&apos;re looking for may have moved or is no
          longer listed.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/services" className="snvora-btn-primary">
            Explore Services
          </Link>
          <Link href="/" className="snvora-btn-outline">
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
