import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbGetHealthDiagnostics } from "@/lib/db/service";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/db/supabase-client";
import { getRequestId, logApiError } from "@/lib/logger";
import { getRazorpayStatus } from "@/lib/payments/razorpay";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  const timestamp = new Date().toISOString();

  try {
    // Active DB liveness check suitable for external uptime monitors
    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { error } = await supabase
        .from("categories")
        .select("id", { count: "exact", head: true });
      if (error) {
        logApiError("/api/health", error, { requestId, detail: "Supabase ping failed" });
        return NextResponse.json(
          { status: "degraded", db: "unreachable", timestamp },
          { status: 503, headers: { "Cache-Control": "no-store" } }
        );
      }
    } else if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { status: "degraded", db: "unconfigured", timestamp },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const session = await getSessionPayload();
    if (session?.role !== "admin") {
      return NextResponse.json(
        {
          status: "ok",
          db: isSupabaseConfigured() ? "ok" : "local",
          timestamp,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    const diagnostics = await dbGetHealthDiagnostics();
    return NextResponse.json(
      {
        ...diagnostics,
        razorpay: getRazorpayStatus(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    logApiError("/api/health", err, { requestId });
    return NextResponse.json(
      { status: "degraded", db: "error", timestamp },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
