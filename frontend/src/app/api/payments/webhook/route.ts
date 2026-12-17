import { NextResponse } from "next/server";
import { dbConfirmOnlinePaymentByOrder } from "@/lib/db/service";
import { getRequestId, logApiError } from "@/lib/logger";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay";

// Razorpay retries webhooks, and Vercel runs many serverless instances, so an
// in-memory "seen events" set cannot dedupe anything. Idempotency lives in the
// database instead: dbConfirmOnlinePaymentByOrder only transitions a booking out of
// a not-yet-paid state once, so replays are harmless no-ops.
export async function POST(request: Request) {
  const requestId = getRequestId(request);
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { error: "Invalid webhook signature." },
        { status: 400 }
      );
    }

    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
          };
        };
      };
    };

    if (event.event === "payment.captured" || event.event === "order.paid") {
      const paymentId = event.payload?.payment?.entity?.id;
      const orderId = event.payload?.payment?.entity?.order_id;
      if (orderId && paymentId) {
        await dbConfirmOnlinePaymentByOrder(orderId, paymentId);
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    logApiError("/api/payments/webhook", err, { requestId });
    return NextResponse.json(
      { error: "Webhook processing error." },
      { status: 500 }
    );
  }
}
