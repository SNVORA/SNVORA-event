import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbGetSavedProviders, dbToggleSavedProvider } from "@/lib/db/service";

export async function GET() {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ savedProviders: [] });
  }

  const data = await dbGetSavedProviders(session.userId);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in to save favourite providers." },
      { status: 401 }
    );
  }

  const body = (await request.json()) as { providerId?: string };
  if (!body.providerId) {
    return NextResponse.json(
      { error: "Provider ID is required." },
      { status: 400 }
    );
  }

  const result = await dbToggleSavedProvider(session.userId, body.providerId);
  return NextResponse.json(result);
}
