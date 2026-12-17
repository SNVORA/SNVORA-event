import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbConfirmOnlinePayment, dbGetBookingById } from "@/lib/db/service";
import { verifyRazorpaySignature } from "@/lib/payments/razorpay";
import { getRequestId, logApiError } from "@/lib/logger";
import { verifySameOrigin } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const requestId = getRequestId(request);
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.emailVerified && session.role !== "admin") {
    return NextResponse.json(
      {
        error: "Please verify your email address before confirming a payment.",
        requiresEmailVerification: true,
      },
      { status: 403 }
    );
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

    // Bind verification strictly to the order ID created on this booking
    if (!booking.razorpayOrderId || booking.razorpayOrderId !== body.razorpayOrderId) {
      return NextResponse.json(
        { error: "Razorpay order does not match this booking." },
        { status: 400 }
      );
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

    const updated = await dbConfirmOnlinePayment(
      booking.id,
      body.razorpayOrderId,
      body.razorpayPaymentId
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
    logApiError("/api/payments/verify", err, { requestId, userId: session.userId });
    return NextResponse.json(
      { error: "Unable to verify payment." },
      { status: 500 }
    );
  }
}
