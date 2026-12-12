import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbGetBookingById, dbUpdateBooking } from "@/lib/db/service";
import { verifyRazorpaySignature } from "@/lib/payments/razorpay";

export async function POST(request: Request) {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      bookingId?: string;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
    };

    if (
      !body.bookingId ||
      !body.razorpayOrderId ||
      !body.razorpayPaymentId ||
      !body.razorpaySignature
    ) {
      return NextResponse.json(
        { error: "Missing Razorpay payment verification fields." },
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

    const valid = verifyRazorpaySignature({
      orderId: body.razorpayOrderId,
      paymentId: body.razorpayPaymentId,
      signature: body.razorpaySignature,
    });

    if (!valid) {
      return NextResponse.json(
        { error: "Invalid Razorpay signature." },
        { status: 400 }
      );
    }

    const updated = await dbUpdateBooking(
      booking.id,
      { userId: session.userId, role: session.role },
      {
        status: "confirmed",
        paymentGatewayStatus: "paid_online",
        razorpayOrderId: body.razorpayOrderId,
        razorpayPaymentId: body.razorpayPaymentId,
      }
    );

    if ("error" in updated) {
      return NextResponse.json(
        { error: updated.error },
        { status: updated.status }
      );
    }

    return NextResponse.json({
      verified: true,
      booking: updated.booking,
      message: "Payment verified and booking confirmed.",
    });
  } catch (err) {
    console.error("Verify payment error:", err);
    return NextResponse.json(
      { error: "Unable to verify payment." },
      { status: 500 }
    );
  }
}
