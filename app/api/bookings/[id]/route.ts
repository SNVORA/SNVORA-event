import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbUpdateBooking } from "@/lib/db/service";
import { getRequestId, logApiError } from "@/lib/logger";
import { verifySameOrigin } from "@/lib/rate-limit";
import { BookingStatus } from "@/types";

const ALLOWED_BOOKING_STATUSES = new Set<BookingStatus>([
  "enquiry",
  "pending",
  "accepted",
  "confirmed",
  "completed",
  "rejected",
  "cancelled",
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const requestId = getRequestId(request);
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const raw = (await request.json()) as Record<string, unknown>;

    if (
      raw.status !== undefined &&
      (typeof raw.status !== "string" ||
        !ALLOWED_BOOKING_STATUSES.has(raw.status as BookingStatus))
    ) {
      return NextResponse.json(
        { error: "Invalid booking status value." },
        { status: 400 }
      );
    }

    // Strict allowlist: never forward payment gateway fields from public PATCH
    const safeBody: {
      status?: BookingStatus;
      totalDealAmount?: number;
      advanceAmount?: number;
    } = {};

    if (typeof raw.status === "string") {
      safeBody.status = raw.status as BookingStatus;
    }
    if (typeof raw.totalDealAmount === "number" && Number.isFinite(raw.totalDealAmount)) {
      safeBody.totalDealAmount = raw.totalDealAmount;
    }
    if (typeof raw.advanceAmount === "number" && Number.isFinite(raw.advanceAmount)) {
      safeBody.advanceAmount = raw.advanceAmount;
    }

    const result = await dbUpdateBooking(
      id,
      { userId: session.userId, role: session.role },
      safeBody
    );

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({
      booking: result.booking,
      message: "Booking status and commission ledger updated.",
    });
  } catch (err) {
    logApiError("/api/bookings/[id]", err, { requestId, userId: session.userId });
    return NextResponse.json(
      { error: "Unable to update booking." },
      { status: 500 }
    );
  }
}
