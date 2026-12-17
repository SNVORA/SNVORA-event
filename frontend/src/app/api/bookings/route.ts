import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbCreateBooking, dbGetBookingsForActor } from "@/lib/db/service";
import { getRequestId, logApiError } from "@/lib/logger";
import { rateLimitOrResponse, verifySameOrigin } from "@/lib/rate-limit";

export async function GET() {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const data = await dbGetBookingsForActor({
    userId: session.userId,
    role: session.role,
  });

  return NextResponse.json(data);
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const requestId = getRequestId(request);
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in as a customer to submit a booking or enquiry." },
      { status: 401 }
    );
  }

  if (session.role !== "customer") {
    return NextResponse.json(
      { error: "Only customer accounts can submit booking or enquiry requests." },
      { status: 403 }
    );
  }

  if (!session.emailVerified) {
    return NextResponse.json(
      {
        error: "Please verify your email address before submitting a booking or enquiry.",
        requiresEmailVerification: true,
      },
      { status: 403 }
    );
  }

  const blocked = await rateLimitOrResponse(
    `bookings:usr:${session.userId}`,
    20,
    60 * 60 * 1000,
    "You have sent many requests recently. Please wait a while before sending more."
  );
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as {
      providerId?: string;
      serviceName?: string;
      eventType?: string;
      eventDate?: string;
      eventCity?: string;
      eventVenue?: string;
      guestCount?: number;
      notes?: string;
      requestType?: "enquiry" | "booking";
    };

    const providerId = typeof body.providerId === "string" ? body.providerId.trim() : "";
    const eventType = typeof body.eventType === "string" ? body.eventType.trim() : "";
    const eventDate = typeof body.eventDate === "string" ? body.eventDate.trim() : "";
    const eventCity = typeof body.eventCity === "string" ? body.eventCity.trim() : "";

    if (!providerId || !eventDate || !eventCity || !eventType) {
      return NextResponse.json(
        { error: "Provider, event type, event date, and city are required." },
        { status: 400 }
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      return NextResponse.json(
        { error: "Please enter a valid event date (YYYY-MM-DD)." },
        { status: 400 }
      );
    }

    const todayIst = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });
    if (eventDate < todayIst) {
      return NextResponse.json(
        { error: "Event date cannot be in the past." },
        { status: 400 }
      );
    }

    const guestCount =
      typeof body.guestCount === "number" &&
      Number.isFinite(body.guestCount) &&
      body.guestCount > 0
        ? Math.min(100_000, Math.round(body.guestCount))
        : undefined;

    // Deal amount is derived server-side from the provider's selected service or startingPrice
    const result = await dbCreateBooking(session.userId, {
      providerId,
      serviceName:
        typeof body.serviceName === "string" ? body.serviceName.slice(0, 120) : undefined,
      eventType: eventType.slice(0, 80),
      eventDate,
      eventCity: eventCity.slice(0, 80),
      eventVenue:
        typeof body.eventVenue === "string" ? body.eventVenue.slice(0, 200) : undefined,
      guestCount,
      notes: typeof body.notes === "string" ? body.notes.slice(0, 2000) : undefined,
      requestType: body.requestType === "enquiry" ? "enquiry" : "booking",
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(
      {
        booking: result.booking,
        message:
          result.booking.requestType === "enquiry"
            ? "Enquiry sent to the service provider!"
            : "Booking request submitted! Track status in your Customer Dashboard.",
      },
      { status: 201 }
    );
  } catch (err) {
    logApiError("/api/bookings", err, { requestId, userId: session.userId });
    return NextResponse.json(
      { error: "Unable to submit request. Please try again." },
      { status: 500 }
    );
  }
}
