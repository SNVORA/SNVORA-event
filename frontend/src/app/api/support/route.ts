import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbCreateSupportTicket, dbGetSupportTickets } from "@/lib/db/service";
import { SupportTicketRecord } from "@/types";

export async function GET() {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tickets = await dbGetSupportTickets({
    userId: session.userId,
    role: session.role,
  });

  return NextResponse.json({ tickets });
}

export async function POST(request: Request) {
  const session = await getSessionPayload();

  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      phone?: string;
      subject?: string;
      category?: SupportTicketRecord["category"];
      message?: string;
    };

    if (
      !body.name?.trim() ||
      !body.email?.trim() ||
      !body.subject?.trim() ||
      !body.message?.trim()
    ) {
      return NextResponse.json(
        { error: "Name, email, subject, and message are required." },
        { status: 400 }
      );
    }

    const ticket = await dbCreateSupportTicket({
      userId: session?.userId,
      name: body.name,
      email: body.email,
      phone: body.phone,
      subject: body.subject,
      category: body.category,
      message: body.message,
    });

    return NextResponse.json(
      {
        ticket,
        message: "Your enquiry has been received. SNVORA support will respond shortly.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Support ticket error:", err);
    return NextResponse.json(
      { error: "Unable to submit message." },
      { status: 500 }
    );
  }
}
