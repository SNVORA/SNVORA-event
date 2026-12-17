"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="snvora-container py-20 text-center">
      <div className="mx-auto max-w-md rounded-3xl border border-lavender-200 bg-white p-8 shadow-card">
        <p className="text-xs font-bold uppercase tracking-widest text-plum-700">
          SNVORA
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-plum-950">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          We couldn&apos;t load this page right now. Please try again or return home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => reset()} className="snvora-btn-primary">
            Try Again
          </button>
          <Link href="/" className="snvora-btn-outline">
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
