import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbGetBookingById, dbUpdateBooking } from "@/lib/db/service";
import { createRazorpayOrderStub } from "@/lib/payments/razorpay";

export async function POST(request: Request) {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { bookingId?: string };
    if (!body.bookingId) {
      return NextResponse.json(
        { error: "Booking ID is required." },
        { status: 400 }
      );
    }

    const booking = await dbGetBookingById(body.bookingId);
    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (booking.customerId !== session.userId && session.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const prepared = await createRazorpayOrderStub({
      bookingCode: booking.bookingCode,
      amountInINR: booking.totalDealAmount,
      notes: {
        bookingId: booking.id,
        providerId: booking.providerId,
        commissionAmountINR: String(booking.commissionAmount),
      },
    });

    if (prepared.orderId) {
      await dbUpdateBooking(
        booking.id,
        { userId: session.userId, role: session.role },
        {
          razorpayOrderId: prepared.orderId,
          paymentGatewayStatus: "order_created",
        }
      );
    }

    return NextResponse.json(prepared);
  } catch (err) {
    console.error("Create payment order error:", err);
    return NextResponse.json(
      { error: "Unable to prepare Razorpay order." },
      { status: 500 }
    );
  }
}
