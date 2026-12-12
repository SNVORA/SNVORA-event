import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbUpdateBooking } from "@/lib/db/service";
import { BookingStatus } from "@/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = (await request.json()) as {
      status?: BookingStatus;
      totalDealAmount?: number;
      advanceAmount?: number;
    };

    const result = await dbUpdateBooking(
      id,
      { userId: session.userId, role: session.role },
      body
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
    console.error("Booking update error:", err);
    return NextResponse.json(
      { error: "Unable to update booking." },
      { status: 500 }
    );
  }
}
