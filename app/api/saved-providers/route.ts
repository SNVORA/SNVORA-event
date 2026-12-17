import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbGetSavedProviders, dbToggleSavedProvider } from "@/lib/db/service";
import { rateLimitOrResponse, verifySameOrigin } from "@/lib/rate-limit";

export async function GET() {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ savedProviders: [] });
  }

  const data = await dbGetSavedProviders(session.userId);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in to save favourite providers." },
      { status: 401 }
    );
  }

  const blocked = await rateLimitOrResponse(`saved:usr:${session.userId}`, 60, 10 * 60 * 1000);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as {
      providerId?: string;
      action?: "toggle" | "remove";
    };
    if (!body.providerId || typeof body.providerId !== "string") {
      return NextResponse.json(
        { error: "Provider ID is required." },
        { status: 400 }
      );
    }

    const result = await dbToggleSavedProvider(
      session.userId,
      body.providerId,
      body.action === "remove" ? "remove" : "toggle"
    );
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
}
