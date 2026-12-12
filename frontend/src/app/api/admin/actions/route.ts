import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbRunAdminAction } from "@/lib/db/service";
import { ApprovalStatus, SettlementStatus, SupportTicketRecord } from "@/types";

export async function POST(request: Request) {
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

    const result = await dbRunAdminAction(body);
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Admin action error:", err);
    return NextResponse.json(
      { error: "Unable to process admin action." },
      { status: 500 }
    );
  }
}
