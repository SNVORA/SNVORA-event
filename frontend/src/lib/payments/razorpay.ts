import crypto from "node:crypto";

/**
 * SNVIBE Razorpay Integration Architecture (Gateway-Ready)
 *
 * No fake payments are processed here. When RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET
 * are configured in `.env.local`, this module prepares real Razorpay order payloads
 * and verifies HMAC-SHA256 payment signatures server-side.
 */

export interface RazorpayConfigStatus {
  configured: boolean;
  keyIdPreview: string | null;
  mode: "live_or_test_configured" | "awaiting_credentials";
}

export function getRazorpayStatus(): RazorpayConfigStatus {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const configured = Boolean(keyId && keySecret);
  return {
    configured,
    keyIdPreview: keyId ? `${keyId.slice(0, 8)}...` : null,
    mode: configured ? "live_or_test_configured" : "awaiting_credentials",
  };
}

export interface CreateOrderInput {
  bookingCode: string;
  amountInINR: number;
  currency?: string;
  notes?: Record<string, string>;
}

export interface PreparedRazorpayOrder {
  gateway: "razorpay";
  status: "ready_for_razorpay" | "order_created";
  orderId: string | null;
  amountPaise: number;
  currency: string;
  receipt: string;
  keyId: string | null;
  message: string;
}

export async function createRazorpayOrderStub(
  input: CreateOrderInput
): Promise<PreparedRazorpayOrder> {
  const amountPaise = Math.round(input.amountInINR * 100);
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() || null;
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || null;

  if (!keyId || !keySecret) {
    return {
      gateway: "razorpay",
      status: "ready_for_razorpay",
      orderId: null,
      amountPaise,
      currency: input.currency || "INR",
      receipt: input.bookingCode,
      keyId: null,
      message:
        "Razorpay keys are not configured yet. Deal and 2% commission have been recorded; payment checkout will activate once NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are added.",
    };
  }

  // Real Razorpay Orders API call using Basic Auth (only runs when credentials exist)
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: input.currency || "INR",
      receipt: input.bookingCode,
      notes: input.notes || {},
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Razorpay order creation failed: ${errText}`);
  }

  const order = (await response.json()) as { id: string; amount: number; currency: string };
  return {
    gateway: "razorpay",
    status: "order_created",
    orderId: order.id,
    amountPaise: order.amount,
    currency: order.currency,
    receipt: input.bookingCode,
    keyId,
    message: "Razorpay order created successfully.",
  };
}

export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");
  const expectedBuf = Buffer.from(expected);
  const sigBuf = Buffer.from(params.signature);
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret || !signatureHeader) return false;
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");
  const expectedBuf = Buffer.from(expected);
  const sigBuf = Buffer.from(signatureHeader);
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}
