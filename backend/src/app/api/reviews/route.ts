import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbCreateReview, dbGetReviews } from "@/lib/db/service";
import { verifySameOrigin } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const providerId = searchParams.get("providerId");
  const session = await getSessionPayload();

  if (!providerId && !session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const reviews = await dbGetReviews({
    providerId,
    customerId: !providerId && session?.role === "customer" ? session.userId : undefined,
    includeHidden: session?.role === "admin",
  });

  return NextResponse.json({ reviews });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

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

    const cleanComment = typeof body.comment === "string" ? body.comment.trim() : "";
    if (!cleanComment || cleanComment.length > 1000) {
      return NextResponse.json(
        { error: "Please write a review comment (up to 1000 characters)." },
        { status: 400 }
      );
    }

    const result = await dbCreateReview(session.userId, {
      bookingId: body.bookingId,
      rating,
      comment: cleanComment,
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
