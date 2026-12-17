"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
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
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-xs font-bold uppercase tracking-widest text-purple-900">
            SNVORA
          </p>
          <h1 className="mt-2 text-2xl font-bold">Unexpected error</h1>
          <p className="mt-2 text-sm text-slate-600">
            An unexpected application error occurred. Our team has been notified.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-6 rounded-full bg-purple-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-purple-950"
          >
            Reload Page
          </button>
        </div>
      </body>
    </html>
  );
}
