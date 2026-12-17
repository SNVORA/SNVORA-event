import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getSessionPayload, isValidImageUrl } from "@/lib/auth";
import { dbRunAdminAction } from "@/lib/db/service";
import { getRequestId, logApiError } from "@/lib/logger";
import { verifySameOrigin } from "@/lib/rate-limit";
import { ApprovalStatus, SettlementStatus, SupportTicketRecord } from "@/types";

const ALLOWED_APPROVAL = new Set<ApprovalStatus>(["pending", "approved", "rejected"]);
const ALLOWED_SETTLEMENT = new Set<SettlementStatus>(["pending", "invoiced", "settled"]);
const ALLOWED_TICKET = new Set<SupportTicketRecord["status"]>([
  "open",
  "in_progress",
  "resolved",
]);

const CATALOG_ACTIONS = new Set([
  "provider_approval",
  "provider_featured",
  "toggle_user_active",
  "add_category",
  "delete_category",
  "toggle_review",
]);

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const requestId = getRequestId(request);
  const session = await getSessionPayload();
  if (!session || session.role !== "admin") {
    return NextResponse.json(
      { error: "Administrator privileges required." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      action:
        | "provider_approval"
        | "provider_featured"
        | "toggle_user_active"
        | "add_category"
        | "delete_category"
        | "settle_commission"
        | "toggle_review"
        | "update_ticket";
      providerId?: string;
      approvalStatus?: ApprovalStatus;
      isFeatured?: boolean;
      userId?: string;
      categoryName?: string;
      categoryDescription?: string;
      categoryImageUrl?: string;
      categoryId?: string;
      commissionId?: string;
      settlementStatus?: SettlementStatus;
      reviewId?: string;
      ticketId?: string;
      ticketStatus?: SupportTicketRecord["status"];
      adminNotes?: string;
    };

    if (body.approvalStatus && !ALLOWED_APPROVAL.has(body.approvalStatus)) {
      return NextResponse.json({ error: "Invalid approval status." }, { status: 400 });
    }
    if (body.settlementStatus && !ALLOWED_SETTLEMENT.has(body.settlementStatus)) {
      return NextResponse.json({ error: "Invalid settlement status." }, { status: 400 });
    }
    if (body.ticketStatus && !ALLOWED_TICKET.has(body.ticketStatus)) {
      return NextResponse.json({ error: "Invalid ticket status." }, { status: 400 });
    }
    if (body.categoryImageUrl && !isValidImageUrl(body.categoryImageUrl)) {
      return NextResponse.json({ error: "Invalid category image URL." }, { status: 400 });
    }

    const result = await dbRunAdminAction(body);
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    if (CATALOG_ACTIONS.has(body.action)) {
      // Public pages are cached for 60s; refresh them right away.
      revalidatePath("/", "layout");
    }

    return NextResponse.json(result);
  } catch (err) {
    logApiError("/api/admin/actions", err, { requestId, userId: session.userId });
    return NextResponse.json(
      { error: "Unable to process admin action." },
      { status: 500 }
    );
  }
}
