import { NextResponse } from "next/server";
import { dbGetHealthDiagnostics } from "@/lib/db/service";
import { getRazorpayStatus } from "@/lib/payments/razorpay";

export async function GET() {
  try {
    const diagnostics = await dbGetHealthDiagnostics();
    return NextResponse.json({
      ...diagnostics,
      razorpay: getRazorpayStatus(),
    });
  } catch (err) {
    console.error("Health check error:", err);
    return NextResponse.json(
      { status: "error", message: "Backend check failed." },
      { status: 500 }
    );
  }
}
