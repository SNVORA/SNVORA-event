import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbGetAdminOverview } from "@/lib/db/service";
import { getRazorpayStatus } from "@/lib/payments/razorpay";

export async function GET() {
  const session = await getSessionPayload();
  if (!session || session.role !== "admin") {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 403 }
    );
  }

  const overview = await dbGetAdminOverview();
  return NextResponse.json({
    ...overview,
    razorpayStatus: getRazorpayStatus(),
  });
}
