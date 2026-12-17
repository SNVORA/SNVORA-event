import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateCommission, MAX_DEAL_AMOUNT_INR } from "../commission.ts";
import type {
  ApprovalStatus,
  BookingRecord,
  BookingStatus,
  CategoryRecord,
  PaymentGatewayStatus,
  ProviderRecord,
  ProviderServicePackage,
  UserRecord,
  UserRole,
} from "../../types/index.ts";

export type DbRow = Record<string, unknown>;

export const DEAL_ACTIVE_STATUSES = new Set<BookingStatus>([
  "accepted",
  "confirmed",
  "completed",
]);

export const BLOCKING_DATE_STATUSES = new Set<BookingStatus>(["accepted", "confirmed"]);
export const DATE_CONFLICT_MESSAGE =
  "This provider already has an accepted booking on that date.";

const USER_PUBLIC_COLUMNS = "id, full_name, role, city, avatar_url, is_active, created_at";
export const USER_CONTACT_COLUMNS =
  "id, full_name, email, phone, role, city, avatar_url, is_active, created_at";

const PROVIDER_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  enquiry: ["enquiry", "pending", "accepted", "rejected", "cancelled"],
  pending: ["pending", "accepted", "rejected", "cancelled"],
  accepted: ["accepted", "confirmed", "completed", "cancelled"],
  confirmed: ["confirmed", "completed", "cancelled"],
  completed: ["completed"],
  rejected: ["rejected"],
  cancelled: ["cancelled"],
};

const CUSTOMER_CANCELLABLE = new Set<BookingStatus>([
  "enquiry",
  "pending",
  "accepted",
  "confirmed",
]);

export function buildBookingCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SNV-${year}-${suffix}`;
}

export function uniqueIds(ids?: Iterable<string | null | undefined>): string[] {
  return [...new Set([...(ids || [])].filter((v): v is string => Boolean(v)))];
}

export function mapUserRow(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    authUserId: row.auth_user_id ? String(row.auth_user_id) : undefined,
    fullName: String(row.full_name),
    email: row.email ? String(row.email) : "",
    phone: row.phone ? String(row.phone) : "",
    passwordHash: row.password_hash ? String(row.password_hash) : "",
    role: row.role as UserRole,
    city: String(row.city || ""),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    isActive: Boolean(row.is_active),
    emailVerified: Boolean(row.email_verified_at),
    tokenVersion: Number(row.token_version ?? 1),
    createdAt: String(row.created_at),
  };
}

export function mapCategoryRow(row: Record<string, unknown>): CategoryRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description),
    imageUrl: String(row.image_url),
    iconName: String(row.icon_name || "Sparkles"),
    isPopular: Boolean(row.is_popular),
    sortOrder: Number(row.sort_order || 0),
  };
}

export function mapProviderRow(
  row: Record<string, unknown>,
  usersById: Map<string, UserRecord>,
  categoriesBySlug: Map<string, CategoryRecord>
): ProviderRecord {
  const userId = String(row.user_id);
  const categorySlug = String(row.category_slug);
  const owner = usersById.get(userId);
  const category = categoriesBySlug.get(categorySlug);

  return {
    id: String(row.id),
    userId,
    businessName: String(row.business_name),
    ownerName: owner?.fullName || "Partner Studio",
    categorySlug,
    categoryName: category?.name || categorySlug,
    city: String(row.city),
    address: String(row.address),
    description: String(row.description),
    yearsExperience: Number(row.years_experience || 1),
    startingPrice: Number(row.starting_price || 0),
    profileImage: String(row.profile_image),
    coverImage: String(row.cover_image || row.profile_image),
    portfolioImages: Array.isArray(row.portfolio_images)
      ? (row.portfolio_images as string[])
      : [],
    availableServices: Array.isArray(row.available_services)
      ? (row.available_services as ProviderServicePackage[])
      : [],
    ratingAvg: Number(row.rating_avg || 0),
    reviewCount: Number(row.review_count || 0),
    isAvailable: Boolean(row.is_available),
    isFeatured: Boolean(row.is_featured),
    approvalStatus: row.approval_status as ApprovalStatus,
    createdAt: String(row.created_at),
  };
}

export function mapBookingRow(
  row: Record<string, unknown>,
  usersById: Map<string, UserRecord>,
  providersById: Map<string, ProviderRecord>
): BookingRecord {
  const customerId = String(row.customer_id);
  const providerId = String(row.provider_id);
  const customer = usersById.get(customerId);
  const provider = providersById.get(providerId);
  const totalDealAmount = Number(row.total_deal_amount || 0);
  const commissionRate = Number(row.commission_rate || 0.02);
  const commissionAmount =
    row.commission_amount !== undefined && row.commission_amount !== null
      ? Number(row.commission_amount)
      : Math.round(totalDealAmount * commissionRate * 100) / 100;
  const providerNetAmount =
    row.provider_net_amount !== undefined && row.provider_net_amount !== null
      ? Number(row.provider_net_amount)
      : Math.max(0, Math.round((totalDealAmount - commissionAmount) * 100) / 100);

  return {
    id: String(row.id),
    bookingCode: String(row.booking_code),
    customerId,
    customerName: customer?.fullName || "Customer",
    customerPhone: customer?.phone || "",
    customerEmail: customer?.email || "",
    providerId,
    providerBusinessName: provider?.businessName || "Provider",
    categoryName: provider?.categoryName || "Event Service",
    serviceName: String(row.service_name),
    eventType: String(row.event_type),
    eventDate: String(row.event_date),
    eventCity: String(row.event_city),
    eventVenue: row.event_venue ? String(row.event_venue) : "",
    guestCount: row.guest_count ? Number(row.guest_count) : undefined,
    notes: row.notes ? String(row.notes) : "",
    requestType: (row.request_type as "enquiry" | "booking") || "booking",
    status: row.status as BookingStatus,
    totalDealAmount,
    advanceAmount: Number(row.advance_amount || 0),
    commissionRate,
    commissionAmount,
    providerNetAmount,
    paymentGatewayStatus:
      (row.payment_gateway_status as PaymentGatewayStatus) || "ready_for_razorpay",
    razorpayOrderId: row.razorpay_order_id
      ? String(row.razorpay_order_id)
      : undefined,
    razorpayPaymentId: row.razorpay_payment_id
      ? String(row.razorpay_payment_id)
      : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

/**
 * Loads only the rows a request actually needs (instead of every user and provider).
 */
export async function fetchScopedMaps(
  supabase: SupabaseClient,
  scope: {
    providerRows?: DbRow[];
    providerIds?: Iterable<string | null | undefined>;
    userIds?: Iterable<string | null | undefined>;
    includeContactFields?: boolean;
  } = {}
) {
  const providerIds = uniqueIds(scope.providerIds);

  const [catsRes, fetchedProviders] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
    scope.providerRows
      ? Promise.resolve({ data: scope.providerRows as DbRow[] })
      : providerIds.length > 0
        ? supabase.from("providers").select("*").in("id", providerIds)
        : Promise.resolve({ data: [] as DbRow[] }),
  ]);

  const providerRows = (fetchedProviders.data || []) as DbRow[];
  const userIds = uniqueIds([
    ...uniqueIds(scope.userIds),
    ...providerRows.map((r) => String(r.user_id)),
  ]);

  const usersRes =
    userIds.length > 0
      ? await supabase
          .from("users")
          .select(scope.includeContactFields ? USER_CONTACT_COLUMNS : USER_PUBLIC_COLUMNS)
          .in("id", userIds)
      : { data: [] as unknown[] };

  const users = ((usersRes.data || []) as unknown as DbRow[]).map((r) => mapUserRow(r));
  const categories = ((catsRes.data || []) as DbRow[]).map((r) => mapCategoryRow(r));
  const usersById = new Map(users.map((u) => [u.id, u]));
  const categoriesBySlug = new Map(categories.map((c) => [c.slug, c]));
  const providers = providerRows.map((r) =>
    mapProviderRow(r, usersById, categoriesBySlug)
  );
  const providersById = new Map(providers.map((p) => [p.id, p]));

  return { users, categories, providers, usersById, categoriesBySlug, providersById };
}

export function scopeForBookingRows(rows: DbRow[]) {
  return {
    providerIds: rows.map((r) => String(r.provider_id)),
    userIds: rows.map((r) => String(r.customer_id)),
    includeContactFields: true,
  };
}

export async function findDateConflict(
  supabase: SupabaseClient,
  providerId: string,
  eventDate: string,
  excludeBookingId?: string
): Promise<{ error: string; status: number } | null> {
  let query = supabase
    .from("bookings")
    .select("id")
    .eq("provider_id", providerId)
    .eq("event_date", eventDate)
    .in("status", [...BLOCKING_DATE_STATUSES])
    .limit(1);
  if (excludeBookingId) query = query.neq("id", excludeBookingId);
  const { data } = await query;
  return data && data.length > 0 ? { error: DATE_CONFLICT_MESSAGE, status: 409 } : null;
}

export function ledgerFromBookingRow(row: DbRow) {
  const totalDealAmount = Number(row.total_deal_amount || 0);
  const commissionRate = Number(row.commission_rate || 0.02);
  const commissionAmount =
    row.commission_amount !== undefined && row.commission_amount !== null
      ? Number(row.commission_amount)
      : calculateCommission(totalDealAmount).commissionAmount;
  const providerNetAmount =
    row.provider_net_amount !== undefined && row.provider_net_amount !== null
      ? Number(row.provider_net_amount)
      : calculateCommission(totalDealAmount).providerNetAmount;
  return { totalDealAmount, commissionRate, commissionAmount, providerNetAmount };
}

export function resolveInitialBookingPrice(
  provider: ProviderRecord,
  serviceName?: string
): { resolvedServiceName: string; priceINR: number } {
  const requested = serviceName?.trim();
  const matched = requested
    ? provider.availableServices.find(
        (s) => s.title.trim().toLowerCase() === requested.toLowerCase()
      )
    : undefined;
  if (matched) {
    return {
      resolvedServiceName: matched.title,
      priceINR: matched.price > 0 ? matched.price : provider.startingPrice,
    };
  }
  return {
    resolvedServiceName: requested || `${provider.categoryName} Package`,
    priceINR: provider.startingPrice,
  };
}

export function validateBookingTransition(params: {
  actorRole: UserRole;
  isProviderOwner: boolean;
  isCustomerOwner: boolean;
  isAdmin: boolean;
  current: BookingRecord;
  body: {
    status?: BookingStatus;
    totalDealAmount?: number;
    advanceAmount?: number;
  };
}):
  | {
      nextStatus: BookingStatus;
      nextDealAmount: number;
      nextAdvanceAmount: number;
    }
  | { error: string; status: number } {
  const { isProviderOwner, isCustomerOwner, isAdmin, current, body } = params;
  const nextStatus = body.status || current.status;

  if (isCustomerOwner && !isAdmin) {
    if (body.totalDealAmount !== undefined || body.advanceAmount !== undefined) {
      return { error: "Customers cannot modify deal amounts.", status: 403 };
    }
    if (nextStatus !== current.status) {
      if (nextStatus !== "cancelled" || !CUSTOMER_CANCELLABLE.has(current.status)) {
        return {
          error: "Customers can only cancel active uncompleted bookings.",
          status: 403,
        };
      }
    }
  } else if (isProviderOwner && !isAdmin) {
    const allowed = PROVIDER_TRANSITIONS[current.status] || [];
    if (!allowed.includes(nextStatus)) {
      return {
        error: `Cannot change booking status from ${current.status} to ${nextStatus}.`,
        status: 400,
      };
    }
    if (
      body.totalDealAmount !== undefined &&
      body.totalDealAmount !== current.totalDealAmount &&
      !["enquiry", "pending"].includes(current.status)
    ) {
      return {
        error: "Deal amount is locked once accepted. Contact SNVORA support for revisions.",
        status: 403,
      };
    }
  }

  let nextDealAmount = current.totalDealAmount;
  if (body.totalDealAmount !== undefined) {
    if (!Number.isFinite(body.totalDealAmount) || body.totalDealAmount < 500) {
      return {
        error: "Deal amount must be at least ₹500.",
        status: 400,
      };
    }
    if (body.totalDealAmount > MAX_DEAL_AMOUNT_INR) {
      return { error: "Deal amount exceeds supported maximum.", status: 400 };
    }
    nextDealAmount = calculateCommission(body.totalDealAmount).totalDealAmount;
  }

  if (DEAL_ACTIVE_STATUSES.has(nextStatus) && nextDealAmount < 500) {
    return {
      error: "Confirmed or accepted deals require an agreed amount of at least ₹500.",
      status: 400,
    };
  }

  let nextAdvanceAmount = current.advanceAmount;
  if (body.advanceAmount !== undefined) {
    const rounded = Math.round(body.advanceAmount);
    if (!Number.isFinite(rounded) || rounded < 0 || rounded > nextDealAmount) {
      return {
        error: "Advance amount must be between ₹0 and the total deal amount.",
        status: 400,
      };
    }
    nextAdvanceAmount = rounded;
  }

  return { nextStatus, nextDealAmount, nextAdvanceAmount };
}

export async function createBookingWithSupabase(
  supabase: SupabaseClient,
  customerId: string,
  input: {
    providerId: string;
    serviceName?: string;
    eventType: string;
    eventDate: string;
    eventCity: string;
    eventVenue?: string;
    guestCount?: number;
    notes?: string;
    requestType?: "enquiry" | "booking";
  }
): Promise<{ booking: BookingRecord } | { error: string; status: number }> {
  const maps = await fetchScopedMaps(supabase, {
    providerIds: [input.providerId],
    userIds: [customerId],
    includeContactFields: true,
  });
  const customer = maps.usersById.get(customerId);
  const provider = maps.providersById.get(input.providerId);
  if (!customer || customer.role !== "customer") {
    return { error: "Customer account not found.", status: 404 };
  }
  if (!provider || provider.approvalStatus !== "approved") {
    return { error: "Selected provider is unavailable.", status: 404 };
  }
  if (provider.userId === customer.id) {
    return { error: "You cannot book your own service listing.", status: 403 };
  }

  const reqType = input.requestType === "enquiry" ? "enquiry" : "booking";
  if (reqType === "booking") {
    const conflict = await findDateConflict(supabase, provider.id, input.eventDate);
    if (conflict) return conflict;
  }
  const { resolvedServiceName, priceINR } = resolveInitialBookingPrice(
    provider,
    input.serviceName
  );
  const breakdown = calculateCommission(priceINR);
  const now = new Date().toISOString();

  const { data: inserted, error } = await supabase
    .from("bookings")
    .insert({
      id: crypto.randomUUID(),
      booking_code: buildBookingCode(),
      customer_id: customer.id,
      provider_id: provider.id,
      service_name: resolvedServiceName,
      event_type: input.eventType.trim(),
      event_date: input.eventDate,
      event_city: input.eventCity.trim(),
      event_venue: input.eventVenue?.trim() || "",
      guest_count: input.guestCount ? Number(input.guestCount) : null,
      notes: input.notes?.trim() || "",
      request_type: reqType,
      status: reqType === "enquiry" ? "enquiry" : "pending",
      total_deal_amount: breakdown.totalDealAmount,
      advance_amount: 0,
      commission_rate: breakdown.commissionRate,
      payment_gateway_status: "ready_for_razorpay",
      created_at: now,
      updated_at: now,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    console.error("Create booking error:", error?.message);
    return { error: "Unable to create booking.", status: 500 };
  }
  return {
    booking: mapBookingRow(inserted, maps.usersById, maps.providersById),
  };
}

export async function updateBookingWithSupabase(
  supabase: SupabaseClient,
  bookingId: string,
  actor: { userId: string; role: UserRole },
  body: {
    status?: BookingStatus;
    totalDealAmount?: number;
    advanceAmount?: number;
  }
): Promise<{ booking: BookingRecord } | { error: string; status: number }> {
  const { data: bkgRow } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .maybeSingle();
  if (!bkgRow) return { error: "Booking not found.", status: 404 };
  const maps = await fetchScopedMaps(supabase, scopeForBookingRows([bkgRow as DbRow]));

  const current = mapBookingRow(bkgRow, maps.usersById, maps.providersById);
  const provider = maps.providersById.get(current.providerId);
  const isProviderOwner =
    actor.role === "provider" && provider?.userId === actor.userId;
  const isCustomerOwner =
    actor.role === "customer" && current.customerId === actor.userId;
  const isAdmin = actor.role === "admin";

  if (!isProviderOwner && !isCustomerOwner && !isAdmin) {
    return { error: "Forbidden", status: 403 };
  }

  const validated = validateBookingTransition({
    actorRole: actor.role,
    isProviderOwner,
    isCustomerOwner,
    isAdmin,
    current,
    body,
  });
  if ("error" in validated) return validated;

  const { nextStatus, nextDealAmount, nextAdvanceAmount } = validated;
  const now = new Date().toISOString();

  if (BLOCKING_DATE_STATUSES.has(nextStatus) && nextStatus !== current.status) {
    const conflict = await findDateConflict(
      supabase,
      current.providerId,
      current.eventDate,
      current.id
    );
    if (conflict) return conflict;
  }

  const { data: updatedRow, error } = await supabase
    .from("bookings")
    .update({
      total_deal_amount: nextDealAmount,
      advance_amount: nextAdvanceAmount,
      status: nextStatus,
      updated_at: now,
    })
    .eq("id", bookingId)
    .select("*")
    .single();
  if (error?.code === "23505") {
    return { error: DATE_CONFLICT_MESSAGE, status: 409 };
  }
  if (error || !updatedRow) return { error: "Unable to update booking.", status: 500 };

  const { data: existingCom } = await supabase
    .from("commissions")
    .select("*")
    .eq("booking_id", bookingId)
    .maybeSingle();

  if (DEAL_ACTIVE_STATUSES.has(nextStatus) && nextDealAmount > 0) {
    const breakdown = ledgerFromBookingRow(updatedRow as DbRow);
    const dealStatus = nextStatus === "completed" ? "completed" : "active";
    if (existingCom) {
      if (existingCom.settlement_status !== "settled") {
        await supabase
          .from("commissions")
          .update({
            total_deal_amount: breakdown.totalDealAmount,
            commission_amount: breakdown.commissionAmount,
            provider_net_amount: breakdown.providerNetAmount,
            deal_status: dealStatus,
          })
          .eq("booking_id", bookingId);
      } else {
        await supabase
          .from("commissions")
          .update({ deal_status: dealStatus })
          .eq("booking_id", bookingId);
      }
    } else {
      await supabase.from("commissions").insert({
        id: crypto.randomUUID(),
        booking_id: bookingId,
        provider_id: current.providerId,
        customer_id: current.customerId,
        total_deal_amount: breakdown.totalDealAmount,
        commission_rate: breakdown.commissionRate,
        commission_amount: breakdown.commissionAmount,
        provider_net_amount: breakdown.providerNetAmount,
        deal_status: dealStatus,
        settlement_status: "pending",
        recorded_at: now,
      });
    }
  } else if (existingCom) {
    await supabase
      .from("commissions")
      .update({ deal_status: "cancelled" })
      .eq("booking_id", bookingId);
  }

  return {
    booking: mapBookingRow(updatedRow, maps.usersById, maps.providersById),
  };
}

export async function confirmOnlinePaymentWithSupabase(
  supabase: SupabaseClient,
  bookingId: string,
  razorpayOrderId: string,
  razorpayPaymentId: string
): Promise<{ booking: BookingRecord } | { error: string; status: number }> {
  const { data: row } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .maybeSingle();
  if (!row) return { error: "Booking not found.", status: 404 };
  const maps = await fetchScopedMaps(supabase, scopeForBookingRows([row as DbRow]));
  const current = mapBookingRow(row, maps.usersById, maps.providersById);

  if (current.razorpayOrderId !== razorpayOrderId) {
    return { error: "Razorpay order mismatch.", status: 400 };
  }
  if (current.status === "cancelled" || current.status === "rejected") {
    return { error: "Cannot confirm payment on a closed booking.", status: 409 };
  }
  if (current.paymentGatewayStatus === "paid_online") {
    return { booking: current };
  }

  const nextStatus: BookingStatus =
    current.status === "completed" ? "completed" : "confirmed";
  const now = new Date().toISOString();

  const paymentFields = {
    payment_gateway_status: "paid_online",
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    updated_at: now,
  };
  let { data: updatedRow, error } = await supabase
    .from("bookings")
    .update({ status: nextStatus, ...paymentFields })
    .eq("id", bookingId)
    .neq("payment_gateway_status", "paid_online")
    .select("*")
    .maybeSingle();

  if (error?.code === "23505") {
    console.error(
      `Payment ${razorpayPaymentId} captured for booking ${bookingId} but the date is already taken.`
    );
    ({ data: updatedRow, error } = await supabase
      .from("bookings")
      .update(paymentFields)
      .eq("id", bookingId)
      .neq("payment_gateway_status", "paid_online")
      .select("*")
      .maybeSingle());
  }

  if (error) {
    return { error: "Unable to record online payment.", status: 500 };
  }
  if (!updatedRow) {
    const { data: latest } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .single();
    return {
      booking: mapBookingRow(latest || row, maps.usersById, maps.providersById),
    };
  }

  const breakdown = ledgerFromBookingRow(updatedRow as DbRow);
  const dealStatus = updatedRow.status === "completed" ? "completed" : "active";
  const { data: existingCom } = await supabase
    .from("commissions")
    .select("id")
    .eq("booking_id", bookingId)
    .maybeSingle();

  if (existingCom) {
    await supabase
      .from("commissions")
      .update({ deal_status: dealStatus })
      .eq("booking_id", bookingId);
  } else if (breakdown.totalDealAmount > 0) {
    await supabase.from("commissions").insert({
      id: crypto.randomUUID(),
      booking_id: bookingId,
      provider_id: current.providerId,
      customer_id: current.customerId,
      total_deal_amount: breakdown.totalDealAmount,
      commission_rate: breakdown.commissionRate,
      commission_amount: breakdown.commissionAmount,
      provider_net_amount: breakdown.providerNetAmount,
      deal_status: dealStatus,
      settlement_status: "pending",
      recorded_at: now,
    });
  }

  return {
    booking: mapBookingRow(updatedRow, maps.usersById, maps.providersById),
  };
}
