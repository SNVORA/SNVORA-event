import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbCreateSupportTicket, dbGetSupportTickets } from "@/lib/db/service";
import { getRequestId, logApiError } from "@/lib/logger";
import {
  checkRateLimit,
  getClientIp,
  isValidEmail,
  verifySameOrigin,
} from "@/lib/rate-limit";
import { SupportTicketRecord } from "@/types";

const ALLOWED_TICKET_CATEGORIES = new Set<SupportTicketRecord["category"]>([
  "general",
  "booking_support",
  "complaint",
  "provider_onboarding",
]);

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
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit(`support:ip:${ip}`, 6, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many support submissions. Please wait a few minutes." },
      { status: 429 }
    );
  }

  const requestId = getRequestId(request);
  const session = await getSessionPayload();

  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      phone?: string;
      subject?: string;
      category?: SupportTicketRecord["category"];
      message?: string;
      companyTrap?: string;
    };

    // Honeypot bot check
    if (body.companyTrap) {
      return NextResponse.json({ message: "Thank you." }, { status: 201 });
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!name || !email || !isValidEmail(email) || !subject || !message) {
      return NextResponse.json(
        { error: "Name, valid email, subject, and message are required." },
        { status: 400 }
      );
    }

    const category: SupportTicketRecord["category"] =
      body.category && ALLOWED_TICKET_CATEGORIES.has(body.category)
        ? body.category
        : "general";

    const ticket = await dbCreateSupportTicket({
      userId: session?.userId,
      name: name.slice(0, 100),
      email: email.slice(0, 120),
      phone: typeof body.phone === "string" ? body.phone.trim().slice(0, 20) : "",
      subject: subject.slice(0, 160),
      category,
      message: message.slice(0, 3000),
    });

    return NextResponse.json(
      {
        ticket,
        message: "Your enquiry has been received. SNVIBE support will respond shortly.",
      },
      { status: 201 }
    );
  } catch (err) {
    logApiError("/api/support", err, { requestId, userId: session?.userId });
    return NextResponse.json(
      { error: "Unable to submit message." },
      { status: 500 }
    );
  }
}
