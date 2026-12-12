import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbCreateReview, dbGetReviews } from "@/lib/db/service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const providerId = searchParams.get("providerId");
  const session = await getSessionPayload();

  const reviews = await dbGetReviews({
    providerId,
    includeHidden: session?.role === "admin",
  });

  return NextResponse.json({ reviews });
}

export async function POST(request: Request) {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in to submit a review." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      bookingId?: string;
      rating?: number;
      comment?: string;
    };

    const rating = Number(body.rating);
    if (!body.bookingId || !Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Booking ID and rating between 1 and 5 are required." },
        { status: 400 }
      );
    }

    if (!body.comment?.trim()) {
      return NextResponse.json(
        { error: "Please write a short review comment." },
        { status: 400 }
      );
    }

    const result = await dbCreateReview(session.userId, {
      bookingId: body.bookingId,
      rating,
      comment: body.comment,
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(
      { review: result.review, message: "Thank you for your review!" },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create review error:", err);
    return NextResponse.json(
      { error: "Unable to submit review." },
      { status: 500 }
    );
  }
}
