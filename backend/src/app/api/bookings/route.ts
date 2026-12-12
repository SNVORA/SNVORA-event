import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbCreateBooking, dbGetBookingsForActor } from "@/lib/db/service";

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
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in as a customer to submit a booking or enquiry." },
      { status: 401 }
    );
  }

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
      totalDealAmount?: number;
    };

    if (!body.providerId || !body.eventDate || !body.eventCity || !body.eventType) {
      return NextResponse.json(
        { error: "Provider, event type, event date, and city are required." },
        { status: 400 }
      );
    }

    const result = await dbCreateBooking(session.userId, {
      providerId: body.providerId,
      serviceName: body.serviceName,
      eventType: body.eventType,
      eventDate: body.eventDate,
      eventCity: body.eventCity,
      eventVenue: body.eventVenue,
      guestCount: body.guestCount,
      notes: body.notes,
      requestType: body.requestType,
      totalDealAmount: body.totalDealAmount,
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
    console.error("Create booking error:", err);
    return NextResponse.json(
      { error: "Unable to submit request. Please try again." },
      { status: 500 }
    );
  }
}
