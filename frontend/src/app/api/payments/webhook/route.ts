import { NextResponse } from "next/server";
import { dbConfirmOnlinePaymentByOrder } from "@/lib/db/service";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay";

const seenWebhookEvents = new Set<string>();

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { error: "Invalid webhook signature." },
        { status: 400 }
      );
    }

    const eventId = request.headers.get("x-razorpay-event-id")?.trim();
    if (eventId && seenWebhookEvents.has(eventId)) {
      return NextResponse.json({ received: true, deduplicated: true });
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

    if (eventId) {
      seenWebhookEvents.add(eventId);
      if (seenWebhookEvents.size > 1000) {
        const first = seenWebhookEvents.values().next().value;
        if (first) seenWebhookEvents.delete(first);
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    return NextResponse.json(
      { error: "Webhook processing error." },
      { status: 500 }
    );
  }
}
