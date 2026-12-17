import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbGetBookingById, dbRecordRazorpayOrder } from "@/lib/db/service";
import { createRazorpayOrderStub } from "@/lib/payments/razorpay";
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
        error: "Please verify your email address before making a payment.",
        requiresEmailVerification: true,
      },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { bookingId?: string };
    if (!body.bookingId || typeof body.bookingId !== "string") {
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

    if (booking.paymentGatewayStatus === "paid_online") {
      return NextResponse.json(
        { error: "This booking has already been paid online." },
        { status: 409 }
      );
    }

    if (!["pending", "accepted", "confirmed"].includes(booking.status)) {
      return NextResponse.json(
        { error: "Payments can only be initiated for pending or accepted bookings." },
        { status: 400 }
      );
    }

    if (booking.totalDealAmount <= 0) {
      return NextResponse.json(
        { error: "Booking deal amount must be greater than zero." },
        { status: 400 }
      );
    }

    // Reuse an existing created Razorpay order if one already exists on this booking
    if (booking.razorpayOrderId && booking.paymentGatewayStatus === "order_created") {
      return NextResponse.json({
        gateway: "razorpay",
        status: "order_created",
        orderId: booking.razorpayOrderId,
        amountPaise: Math.round(booking.totalDealAmount * 100),
        currency: "INR",
        receipt: booking.bookingCode,
        keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() || null,
        message: "Existing Razorpay order ready.",
      });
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
      await dbRecordRazorpayOrder(booking.id, prepared.orderId);
    }

    return NextResponse.json(prepared);
  } catch (err) {
    logApiError("/api/payments/create-order", err, {
      requestId,
      userId: session.userId,
    });
    return NextResponse.json(
      { error: "Unable to prepare Razorpay order." },
      { status: 500 }
    );
  }
}
