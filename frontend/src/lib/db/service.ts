import crypto from "node:crypto";
import { SupabaseClient } from "@supabase/supabase-js";
import {
  hashPasswordAsync,
  toSafeUser,
  verifyPasswordAsync,
} from "@/lib/auth";
import { calculateCommission, MAX_DEAL_AMOUNT_INR } from "@/lib/commission";
import {
  generateId,
  readDatabase,
  updateDatabase,
} from "@/lib/db/store";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/db/supabase-client";
import { createInitialSeedData } from "@/lib/db/seed-data";
import {
  ApprovalStatus,
  BookingRecord,
  BookingStatus,
  CategoryRecord,
  CommissionRecord,
  PaymentGatewayStatus,
  ProviderRecord,
  ProviderServicePackage,
  ReviewRecord,
  SafeUser,
  SettlementStatus,
  SupportTicketRecord,
  UserRecord,
  UserRole,
} from "@/types";

const DEAL_ACTIVE_STATUSES = new Set<BookingStatus>([
  "accepted",
  "confirmed",
  "completed",
]);

function getDbClientOrThrowLocal(): SupabaseClient | null {
  const supabase = getSupabaseAdmin();
  if (!supabase && process.env.NODE_ENV === "production") {
    throw new Error(
      "Supabase is not configured. Production deployments require NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return supabase;
}

function buildBookingCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SNV-${year}-${suffix}`;
}

function maskPublicCustomerName(fullName?: string): string {
  const parts = (fullName || "Customer").trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || "Verified Customer";
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

function mapUserRow(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    email: row.email ? String(row.email) : "",
    phone: row.phone ? String(row.phone) : "",
    passwordHash: row.password_hash ? String(row.password_hash) : "",
    role: row.role as UserRole,
    city: String(row.city || ""),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at),
  };
}

function mapCategoryRow(row: Record<string, unknown>): CategoryRecord {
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

function mapProviderRow(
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

function mapBookingRow(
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
      : Math.round(totalDealAmount * commissionRate);
  const providerNetAmount =
    row.provider_net_amount !== undefined && row.provider_net_amount !== null
      ? Number(row.provider_net_amount)
      : Math.max(0, totalDealAmount - commissionAmount);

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

function mapCommissionRow(
  row: Record<string, unknown>,
  bookingsById: Map<string, BookingRecord>,
  usersById: Map<string, UserRecord>,
  providersById: Map<string, ProviderRecord>
): CommissionRecord {
  const bookingId = String(row.booking_id);
  const providerId = String(row.provider_id);
  const customerId = String(row.customer_id);
  return {
    id: String(row.id),
    bookingId,
    bookingCode: bookingsById.get(bookingId)?.bookingCode || bookingId,
    providerId,
    providerBusinessName:
      providersById.get(providerId)?.businessName || "Provider",
    customerId,
    customerName: usersById.get(customerId)?.fullName || "Customer",
    totalDealAmount: Number(row.total_deal_amount || 0),
    commissionRate: Number(row.commission_rate || 0.02),
    commissionAmount: Number(row.commission_amount || 0),
    providerNetAmount: Number(row.provider_net_amount || 0),
    dealStatus: row.deal_status as "active" | "completed" | "cancelled",
    settlementStatus: row.settlement_status as SettlementStatus,
    recordedAt: String(row.recorded_at),
    settledAt: row.settled_at ? String(row.settled_at) : undefined,
  };
}

function mapReviewRow(
  row: Record<string, unknown>,
  usersById: Map<string, UserRecord>,
  providersById: Map<string, ProviderRecord>,
  maskCustomer = false
): ReviewRecord {
  const customerId = String(row.customer_id);
  const providerId = String(row.provider_id);
  const rawName = usersById.get(customerId)?.fullName || "Customer";
  return {
    id: String(row.id),
    bookingId: String(row.booking_id),
    customerId: maskCustomer ? "" : customerId,
    customerName: maskCustomer ? maskPublicCustomerName(rawName) : rawName,
    providerId,
    providerBusinessName:
      providersById.get(providerId)?.businessName || "Provider",
    rating: Number(row.rating || 5),
    comment: String(row.comment),
    isVisible: Boolean(row.is_visible),
    createdAt: String(row.created_at),
  };
}

function mapTicketRow(row: Record<string, unknown>): SupportTicketRecord {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    name: String(row.name),
    email: String(row.email),
    phone: row.phone ? String(row.phone) : "",
    subject: String(row.subject),
    category: row.category as SupportTicketRecord["category"],
    message: String(row.message),
    status: row.status as SupportTicketRecord["status"],
    adminNotes: row.admin_notes ? String(row.admin_notes) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

let supabaseSeedVerified = false;
let supabaseSeedInFlight: Promise<void> | null = null;

async function ensureSupabaseSeeded(supabase: SupabaseClient): Promise<void> {
  if (supabaseSeedVerified) return;
  if (
    process.env.NODE_ENV === "production" &&
    process.env.SNVORA_SEED_DEMO !== "true"
  ) {
    supabaseSeedVerified = true;
    return;
  }
  if (supabaseSeedInFlight) {
    await supabaseSeedInFlight;
    return;
  }

  supabaseSeedInFlight = (async () => {
    const { count, error } = await supabase
      .from("categories")
      .select("*", { count: "exact", head: true });
    if (error) {
      console.error("Supabase seed check error:", error.message);
      return;
    }
    if ((count ?? 0) > 0) {
      supabaseSeedVerified = true;
      return;
    }

    const seed = createInitialSeedData();
    const userIdMap = new Map<string, string>();
    const providerIdMap = new Map<string, string>();
    const bookingIdMap = new Map<string, string>();

    await supabase.from("categories").insert(
      seed.categories.map((cat) => ({
        id: crypto.randomUUID(),
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        image_url: cat.imageUrl,
        icon_name: cat.iconName,
        is_popular: cat.isPopular,
        sort_order: cat.sortOrder,
      }))
    );

    const userRows = seed.users.map((usr) => {
      const newId = crypto.randomUUID();
      userIdMap.set(usr.id, newId);
      return {
        id: newId,
        full_name: usr.fullName,
        email: usr.email,
        phone: usr.phone,
        password_hash: usr.passwordHash,
        role: usr.role,
        city: usr.city,
        is_active: usr.isActive,
        created_at: usr.createdAt,
      };
    });
    await supabase.from("users").insert(userRows);

    const providerRows = seed.providers.map((prov) => {
      const newId = crypto.randomUUID();
      providerIdMap.set(prov.id, newId);
      return {
        id: newId,
        user_id: userIdMap.get(prov.userId),
        business_name: prov.businessName,
        category_slug: prov.categorySlug,
        city: prov.city,
        address: prov.address,
        description: prov.description,
        years_experience: prov.yearsExperience,
        starting_price: prov.startingPrice,
        profile_image: prov.profileImage,
        cover_image: prov.coverImage,
        portfolio_images: prov.portfolioImages,
        available_services: prov.availableServices,
        rating_avg: prov.ratingAvg,
        review_count: prov.reviewCount,
        is_available: prov.isAvailable,
        is_featured: prov.isFeatured,
        approval_status: prov.approvalStatus,
        created_at: prov.createdAt,
      };
    });
    await supabase.from("providers").insert(providerRows);

    const bookingRows = seed.bookings.map((bkg) => {
      const newId = crypto.randomUUID();
      bookingIdMap.set(bkg.id, newId);
      return {
        id: newId,
        booking_code: bkg.bookingCode,
        customer_id: userIdMap.get(bkg.customerId),
        provider_id: providerIdMap.get(bkg.providerId),
        service_name: bkg.serviceName,
        event_type: bkg.eventType,
        event_date: bkg.eventDate,
        event_city: bkg.eventCity,
        event_venue: bkg.eventVenue,
        guest_count: bkg.guestCount,
        notes: bkg.notes,
        request_type: bkg.requestType,
        status: bkg.status,
        total_deal_amount: bkg.totalDealAmount,
        advance_amount: bkg.advanceAmount,
        commission_rate: bkg.commissionRate,
        payment_gateway_status: bkg.paymentGatewayStatus,
        created_at: bkg.createdAt,
        updated_at: bkg.updatedAt,
      };
    });
    await supabase.from("bookings").insert(bookingRows);

    await Promise.all([
      supabase.from("commissions").insert(
        seed.commissions.map((com) => ({
          id: crypto.randomUUID(),
          booking_id: bookingIdMap.get(com.bookingId),
          provider_id: providerIdMap.get(com.providerId),
          customer_id: userIdMap.get(com.customerId),
          total_deal_amount: com.totalDealAmount,
          commission_rate: com.commissionRate,
          commission_amount: com.commissionAmount,
          provider_net_amount: com.providerNetAmount,
          deal_status: com.dealStatus,
          settlement_status: com.settlementStatus,
          recorded_at: com.recordedAt,
          settled_at: com.settledAt,
        }))
      ),
      supabase.from("reviews").insert(
        seed.reviews.map((rev) => ({
          id: crypto.randomUUID(),
          booking_id: bookingIdMap.get(rev.bookingId),
          customer_id: userIdMap.get(rev.customerId),
          provider_id: providerIdMap.get(rev.providerId),
          rating: rev.rating,
          comment: rev.comment,
          is_visible: rev.isVisible,
          created_at: rev.createdAt,
        }))
      ),
      supabase.from("saved_providers").insert(
        seed.savedProviders.map((sav) => ({
          id: crypto.randomUUID(),
          customer_id: userIdMap.get(sav.customerId),
          provider_id: providerIdMap.get(sav.providerId),
          created_at: sav.createdAt,
        }))
      ),
      supabase.from("support_tickets").insert(
        seed.supportTickets.map((tkt) => ({
          id: crypto.randomUUID(),
          user_id: tkt.userId ? userIdMap.get(tkt.userId) : null,
          name: tkt.name,
          email: tkt.email,
          phone: tkt.phone,
          subject: tkt.subject,
          category: tkt.category,
          message: tkt.message,
          status: tkt.status,
          created_at: tkt.createdAt,
          updated_at: tkt.updatedAt,
        }))
      ),
    ]);

    supabaseSeedVerified = true;
  })();

  try {
    await supabaseSeedInFlight;
  } finally {
    supabaseSeedInFlight = null;
  }
}

async function fetchSupabaseHydrationMaps(
  supabase: SupabaseClient,
  opts?: { includeContactFields?: boolean }
) {
  await ensureSupabaseSeeded(supabase);
  const usersPromise = opts?.includeContactFields
    ? supabase
        .from("users")
        .select("id, full_name, email, phone, role, city, avatar_url, is_active, created_at")
    : supabase
        .from("users")
        .select("id, full_name, role, city, avatar_url, is_active, created_at");

  const [usersRes, catsRes, provsRes] = await Promise.all([
    usersPromise,
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
    supabase.from("providers").select("*"),
  ]);

  const users = (usersRes.data || []).map((r) => mapUserRow(r));
  const categories = (catsRes.data || []).map((r) => mapCategoryRow(r));
  const usersById = new Map(users.map((u) => [u.id, u]));
  const categoriesBySlug = new Map(categories.map((c) => [c.slug, c]));
  const providers = (provsRes.data || []).map((r) =>
    mapProviderRow(r, usersById, categoriesBySlug)
  );
  const providersById = new Map(providers.map((p) => [p.id, p]));

  return { users, categories, providers, usersById, categoriesBySlug, providersById };
}

export async function dbGetCategories(): Promise<CategoryRecord[]> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    await ensureSupabaseSeeded(supabase);
    const { data } = await supabase
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true });
    return (data || []).map((r) => mapCategoryRow(r));
  }
  const db = readDatabase();
  return [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function dbGetProviders(filters?: {
  q?: string;
  category?: string;
  city?: string;
  maxPrice?: number;
  minRating?: number;
  availableOnly?: boolean;
  includeUnapproved?: boolean;
}): Promise<ProviderRecord[]> {
  let providers: ProviderRecord[];
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase);
    providers = maps.providers;
  } else {
    providers = readDatabase().providers;
  }

  return providers.filter((p) => {
    if (!filters?.includeUnapproved && p.approvalStatus !== "approved") return false;
    if (filters?.category && p.categorySlug.toLowerCase() !== filters.category.toLowerCase()) {
      return false;
    }
    if (filters?.city && p.city.toLowerCase() !== filters.city.toLowerCase()) {
      return false;
    }
    if (filters?.maxPrice && filters.maxPrice > 0 && p.startingPrice > filters.maxPrice) {
      return false;
    }
    if (filters?.minRating && filters.minRating > 0 && p.ratingAvg < filters.minRating) {
      return false;
    }
    if (filters?.availableOnly && !p.isAvailable) return false;
    if (filters?.q) {
      const q = filters.q.toLowerCase();
      const hay = `${p.businessName} ${p.categoryName} ${p.city} ${p.description} ${p.ownerName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export async function dbGetProviderWithReviews(id: string): Promise<{
  provider: ProviderRecord | null;
  reviews: ReviewRecord[];
}> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase);
    const provider = maps.providersById.get(id) || null;
    if (!provider) return { provider: null, reviews: [] };
    const { data: revRows } = await supabase
      .from("reviews")
      .select("*")
      .eq("provider_id", id)
      .eq("is_visible", true)
      .order("created_at", { ascending: false });
    const reviews = (revRows || []).map((r) =>
      mapReviewRow(r, maps.usersById, maps.providersById, true)
    );
    return { provider, reviews };
  }

  const db = readDatabase();
  const provider = db.providers.find((p) => p.id === id) || null;
  if (!provider) return { provider: null, reviews: [] };
  const reviews = db.reviews
    .filter((r) => r.providerId === id && r.isVisible)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => ({
      ...r,
      customerId: "",
      customerName: maskPublicCustomerName(r.customerName),
    }));
  return { provider, reviews };
}

export async function dbFindUserByEmail(email: string): Promise<UserRecord | null> {
  const normalized = email.trim().toLowerCase();
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    await ensureSupabaseSeeded(supabase);
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("email", normalized)
      .maybeSingle();
    return data ? mapUserRow(data) : null;
  }
  const db = readDatabase();
  return db.users.find((u) => u.email.toLowerCase() === normalized) || null;
}

export async function dbGetMe(userId: string): Promise<{
  user: SafeUser | null;
  provider: ProviderRecord | null;
}> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    await ensureSupabaseSeeded(supabase);
    const { data: userRow } = await supabase
      .from("users")
      .select("id, full_name, email, phone, role, city, avatar_url, is_active, created_at")
      .eq("id", userId)
      .maybeSingle();
    if (!userRow || !userRow.is_active) return { user: null, provider: null };
    const user = mapUserRow(userRow);
    let provider: ProviderRecord | null = null;
    if (user.role === "provider") {
      const maps = await fetchSupabaseHydrationMaps(supabase, {
        includeContactFields: true,
      });
      provider = maps.providers.find((p) => p.userId === user.id) || null;
    }
    return { user: toSafeUser(user), provider };
  }

  const db = readDatabase();
  const user = db.users.find((u) => u.id === userId);
  if (!user || !user.isActive) return { user: null, provider: null };
  const provider =
    user.role === "provider"
      ? db.providers.find((p) => p.userId === user.id) || null
      : null;
  return { user: toSafeUser(user), provider };
}

export async function dbRegisterUser(input: {
  role: "customer" | "provider";
  fullName: string;
  email: string;
  phone: string;
  password: string;
  city: string;
  businessName?: string;
  address?: string;
  categorySlug?: string;
  description?: string;
  yearsExperience?: number;
  startingPrice?: number;
  portfolioImages?: string[];
  profileImage?: string;
  availableServices?: Array<{
    title: string;
    description: string;
    price: number;
    unit: string;
  }>;
}): Promise<{ user: UserRecord } | { error: string; status: number }> {
  const email = input.email.trim().toLowerCase();
  const existing = await dbFindUserByEmail(email);
  if (existing) {
    return { error: "An account with this email address already exists.", status: 409 };
  }

  const passwordHash = await hashPasswordAsync(input.password);
  const now = new Date().toISOString();
  const supabase = getDbClientOrThrowLocal();

  if (supabase) {
    await ensureSupabaseSeeded(supabase);
    let matchedCategory: CategoryRecord | undefined;
    if (input.role === "provider") {
      const cats = await dbGetCategories();
      matchedCategory = cats.find((c) => c.slug === input.categorySlug);
      if (!matchedCategory) {
        return { error: "Selected service category does not exist.", status: 400 };
      }
    }

    const userId = crypto.randomUUID();
    const { data: userRow, error: userErr } = await supabase
      .from("users")
      .insert({
        id: userId,
        full_name: input.fullName,
        email,
        phone: input.phone,
        password_hash: passwordHash,
        role: input.role,
        city: input.city,
        is_active: true,
        created_at: now,
      })
      .select("id, full_name, email, phone, role, city, avatar_url, is_active, created_at")
      .single();

    if (userErr || !userRow) {
      console.error("User register error:", userErr?.message);
      return { error: "Unable to create account. Please try again.", status: 500 };
    }

    if (input.role === "provider" && matchedCategory) {
      const fallbackImg = matchedCategory.imageUrl || "/images/service-decoration.jpg";
      const portfolio =
        input.portfolioImages && input.portfolioImages.length > 0
          ? input.portfolioImages
          : [fallbackImg];
      const services =
        input.availableServices && input.availableServices.length > 0
          ? input.availableServices.map((s) => ({
              id: generateId("srv"),
              title: s.title.trim(),
              description: s.description.trim(),
              price: Number(s.price) || Number(input.startingPrice) || 15000,
              unit: s.unit?.trim() || "per event",
            }))
          : [
              {
                id: generateId("srv"),
                title: `${matchedCategory.name} Signature Package`,
                description: (input.description || "").trim().slice(0, 140),
                price: Number(input.startingPrice) || 25000,
                unit: "per event",
              },
            ];

      const { error: provErr } = await supabase.from("providers").insert({
        id: crypto.randomUUID(),
        user_id: userId,
        business_name: input.businessName!.trim(),
        category_slug: matchedCategory.slug,
        city: input.city,
        address: input.address!.trim(),
        description: input.description!.trim(),
        years_experience: Math.max(0, Number(input.yearsExperience) || 1),
        starting_price: Math.max(0, Number(input.startingPrice) || 15000),
        profile_image: input.profileImage || portfolio[0] || fallbackImg,
        cover_image: portfolio[0] || fallbackImg,
        portfolio_images: portfolio,
        available_services: services,
        rating_avg: 0,
        review_count: 0,
        is_available: true,
        is_featured: false,
        approval_status: "pending",
        created_at: now,
      });

      if (provErr) {
        console.error("Provider register rollback:", provErr.message);
        await supabase.from("users").delete().eq("id", userId);
        return {
          error: "Unable to create provider profile. Please verify your details.",
          status: 500,
        };
      }
    }

    return { user: mapUserRow(userRow) };
  }

  // Local JSON store
  const createdUser = updateDatabase((state) => {
    const userId = generateId("usr");
    const newUser: UserRecord = {
      id: userId,
      fullName: input.fullName,
      email,
      phone: input.phone,
      passwordHash,
      role: input.role,
      city: input.city,
      isActive: true,
      createdAt: now,
    };
    state.users.push(newUser);

    if (input.role === "provider") {
      const category = state.categories.find((c) => c.slug === input.categorySlug);
      const fallbackImg = category?.imageUrl || "/images/service-decoration.jpg";
      const portfolio =
        input.portfolioImages && input.portfolioImages.length > 0
          ? input.portfolioImages
          : [fallbackImg];
      const services =
        input.availableServices && input.availableServices.length > 0
          ? input.availableServices.map((s, idx) => ({
              id: generateId(`srv-${idx}`),
              title: s.title.trim(),
              description: s.description.trim(),
              price: Number(s.price) || Number(input.startingPrice) || 15000,
              unit: s.unit?.trim() || "per event",
            }))
          : [
              {
                id: generateId("srv"),
                title: `${category?.name || "Event"} Signature Package`,
                description: (input.description || "").trim().slice(0, 140),
                price: Number(input.startingPrice) || 25000,
                unit: "per event",
              },
            ];

      state.providers.push({
        id: generateId("prov"),
        userId,
        businessName: input.businessName!.trim(),
        ownerName: input.fullName,
        categorySlug: category?.slug || input.categorySlug!,
        categoryName: category?.name || input.categorySlug!,
        city: input.city,
        address: input.address!.trim(),
        description: input.description!.trim(),
        yearsExperience: Math.max(0, Number(input.yearsExperience) || 1),
        startingPrice: Math.max(0, Number(input.startingPrice) || 15000),
        profileImage: input.profileImage || portfolio[0] || fallbackImg,
        coverImage: portfolio[0] || fallbackImg,
        portfolioImages: portfolio,
        availableServices: services,
        ratingAvg: 0,
        reviewCount: 0,
        isAvailable: true,
        isFeatured: false,
        approvalStatus: "pending",
        createdAt: now,
      });
    }

    return newUser;
  });

  return { user: createdUser };
}

export async function dbUpdateUserAccount(
  userId: string,
  body: {
    fullName?: string;
    email?: string;
    phone?: string;
    city?: string;
    currentPassword?: string;
    newPassword?: string;
  }
): Promise<{ user: SafeUser } | { error: string; status: number }> {
  const normalizedEmail = body.email?.trim().toLowerCase();

  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const { data: row } = await supabase
      .from("users")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (!row) return { error: "User not found", status: 404 };
    const user = mapUserRow(row);

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.fullName?.trim()) updates.full_name = body.fullName.trim();
    if (body.phone?.trim()) updates.phone = body.phone.trim();
    if (body.city?.trim()) updates.city = body.city.trim();

    const changingEmail =
      Boolean(normalizedEmail) && normalizedEmail !== user.email.toLowerCase();
    if (changingEmail || body.newPassword) {
      if (
        !body.currentPassword ||
        !(await verifyPasswordAsync(body.currentPassword, user.passwordHash))
      ) {
        return {
          error: "Current password is required to change email or password.",
          status: 400,
        };
      }
    }

    if (changingEmail && normalizedEmail) {
      const { data: dup } = await supabase
        .from("users")
        .select("id")
        .eq("email", normalizedEmail)
        .neq("id", userId)
        .maybeSingle();
      if (dup) {
        return { error: "Another account already uses this email.", status: 409 };
      }
      updates.email = normalizedEmail;
    }

    if (body.newPassword) {
      const minLen = user.role === "admin" ? 10 : 8;
      if (body.newPassword.length < minLen || body.newPassword.length > 128) {
        return {
          error: `New password must be between ${minLen} and 128 characters.`,
          status: 400,
        };
      }
      updates.password_hash = await hashPasswordAsync(body.newPassword);
    }

    const { data: updated, error } = await supabase
      .from("users")
      .update(updates)
      .eq("id", userId)
      .select("id, full_name, email, phone, role, city, avatar_url, is_active, created_at")
      .single();
    if (error || !updated) return { error: "Unable to update account.", status: 500 };
    return { user: toSafeUser(mapUserRow(updated)) };
  }

  const verifiedLocalCurrent = body.currentPassword
    ? await (async () => {
        const currentDb = readDatabase();
        const currentUser = currentDb.users.find((u) => u.id === userId);
        return currentUser
          ? verifyPasswordAsync(body.currentPassword!, currentUser.passwordHash)
          : false;
      })()
    : false;
  const newLocalHash = body.newPassword
    ? await hashPasswordAsync(body.newPassword)
    : undefined;

  return updateDatabase((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: "User not found", status: 404 };
    if (body.fullName?.trim()) user.fullName = body.fullName.trim();
    if (body.phone?.trim()) user.phone = body.phone.trim();
    if (body.city?.trim()) user.city = body.city.trim();
    const changingEmail =
      Boolean(normalizedEmail) && normalizedEmail !== user.email.toLowerCase();
    if ((changingEmail || body.newPassword) && !verifiedLocalCurrent) {
      return {
        error: "Current password is required to change email or password.",
        status: 400,
      };
    }
    if (changingEmail && normalizedEmail) {
      if (
        db.users.some(
          (u) => u.id !== userId && u.email.toLowerCase() === normalizedEmail
        )
      ) {
        return { error: "Another account already uses this email.", status: 409 };
      }
      user.email = normalizedEmail;
    }
    if (body.newPassword) {
      const minLen = user.role === "admin" ? 10 : 8;
      if (body.newPassword.length < minLen || body.newPassword.length > 128) {
        return {
          error: `New password must be between ${minLen} and 128 characters.`,
          status: 400,
        };
      }
      user.passwordHash = newLocalHash!;
    }
    return { user: toSafeUser(user) };
  });
}

export async function dbUpdateProviderProfile(
  providerId: string,
  actor: { userId: string; role: UserRole },
  body: {
    businessName?: string;
    city?: string;
    address?: string;
    description?: string;
    yearsExperience?: number;
    startingPrice?: number;
    isAvailable?: boolean;
    profileImage?: string;
    coverImage?: string;
    portfolioImages?: string[];
    availableServices?: ProviderServicePackage[];
  }
): Promise<{ provider: ProviderRecord } | { error: string; status: number }> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase);

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.businessName?.trim()) updates.business_name = body.businessName.trim();
    if (body.city?.trim()) updates.city = body.city.trim();
    if (body.address?.trim()) updates.address = body.address.trim();
    if (body.description?.trim()) updates.description = body.description.trim();
    if (typeof body.yearsExperience === "number" && body.yearsExperience >= 0) {
      updates.years_experience = body.yearsExperience;
    }
    if (typeof body.startingPrice === "number" && body.startingPrice >= 0) {
      updates.starting_price = body.startingPrice;
    }
    if (typeof body.isAvailable === "boolean") updates.is_available = body.isAvailable;
    if (body.profileImage) updates.profile_image = body.profileImage;
    if (body.coverImage) updates.cover_image = body.coverImage;
    if (Array.isArray(body.portfolioImages)) updates.portfolio_images = body.portfolioImages;
    if (Array.isArray(body.availableServices)) {
      updates.available_services = body.availableServices.map((s) => ({
        id: s.id || generateId("srv"),
        title: s.title.trim(),
        description: s.description.trim(),
        price: Math.max(0, Number(s.price) || 0),
        unit: s.unit?.trim() || "per event",
      }));
    }

    const { data: updated, error } = await supabase
      .from("providers")
      .update(updates)
      .eq("id", providerId)
      .select("*")
      .single();
    if (error || !updated) return { error: "Update failed.", status: 500 };
    return {
      provider: mapProviderRow(updated, maps.usersById, maps.categoriesBySlug),
    };
  }

  return updateDatabase((db) => {
    const provider = db.providers.find((p) => p.id === providerId);
    if (!provider) return { error: "Provider not found.", status: 404 };
    if (actor.role !== "admin" && provider.userId !== actor.userId) {
      return { error: "Forbidden", status: 403 };
    }
    if (body.businessName?.trim()) provider.businessName = body.businessName.trim();
    if (body.city?.trim()) provider.city = body.city.trim();
    if (body.address?.trim()) provider.address = body.address.trim();
    if (body.description?.trim()) provider.description = body.description.trim();
    if (typeof body.yearsExperience === "number" && body.yearsExperience >= 0) {
      provider.yearsExperience = body.yearsExperience;
    }
    if (typeof body.startingPrice === "number" && body.startingPrice >= 0) {
      provider.startingPrice = body.startingPrice;
    }
    if (typeof body.isAvailable === "boolean") provider.isAvailable = body.isAvailable;
    if (body.profileImage) provider.profileImage = body.profileImage;
    if (body.coverImage) provider.coverImage = body.coverImage;
    if (Array.isArray(body.portfolioImages)) provider.portfolioImages = body.portfolioImages;
    if (Array.isArray(body.availableServices)) {
      provider.availableServices = body.availableServices.map((s) => ({
        id: s.id || generateId("srv"),
        title: s.title.trim(),
        description: s.description.trim(),
        price: Math.max(0, Number(s.price) || 0),
        unit: s.unit?.trim() || "per event",
      }));
    }
    return { provider };
  });
}

export async function dbGetBookingsForActor(actor: {
  userId: string;
  role: UserRole;
}): Promise<{ bookings: BookingRecord[]; commissions: CommissionRecord[] }> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase, {
      includeContactFields: true,
    });
    const [bkgRes, comRes] = await Promise.all([
      supabase.from("bookings").select("*").order("created_at", { ascending: false }),
      supabase.from("commissions").select("*").order("recorded_at", { ascending: false }),
    ]);
    const allBookings = (bkgRes.data || []).map((r) =>
      mapBookingRow(r, maps.usersById, maps.providersById)
    );
    const bookingsById = new Map(allBookings.map((b) => [b.id, b]));
    const allCommissions = (comRes.data || []).map((r) =>
      mapCommissionRow(r, bookingsById, maps.usersById, maps.providersById)
    );

    if (actor.role === "admin") {
      return { bookings: allBookings, commissions: allCommissions };
    }
    if (actor.role === "provider") {
      const provider = maps.providers.find((p) => p.userId === actor.userId);
      if (!provider) return { bookings: [], commissions: [] };
      return {
        bookings: allBookings.filter((b) => b.providerId === provider.id),
        commissions: allCommissions.filter((c) => c.providerId === provider.id),
      };
    }
    return {
      bookings: allBookings.filter((b) => b.customerId === actor.userId),
      commissions: [],
    };
  }

  const db = readDatabase();
  if (actor.role === "admin") {
    return {
      bookings: [...db.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      commissions: [...db.commissions].sort((a, b) =>
        b.recordedAt.localeCompare(a.recordedAt)
      ),
    };
  }
  if (actor.role === "provider") {
    const provider = db.providers.find((p) => p.userId === actor.userId);
    if (!provider) return { bookings: [], commissions: [] };
    return {
      bookings: db.bookings
        .filter((b) => b.providerId === provider.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      commissions: db.commissions
        .filter((c) => c.providerId === provider.id)
        .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)),
    };
  }
  return {
    bookings: db.bookings
      .filter((b) => b.customerId === actor.userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    commissions: [],
  };
}

export async function dbGetBookingById(bookingId: string): Promise<BookingRecord | null> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase, {
      includeContactFields: true,
    });
    const { data } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .maybeSingle();
    return data ? mapBookingRow(data, maps.usersById, maps.providersById) : null;
  }
  const db = readDatabase();
  return db.bookings.find((b) => b.id === bookingId) || null;
}

function resolveInitialBookingPrice(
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

export async function dbCreateBooking(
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
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase, {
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

  return updateDatabase((db) => {
    const customer = db.users.find((u) => u.id === customerId);
    const provider = db.providers.find(
      (p) => p.id === input.providerId && p.approvalStatus === "approved"
    );
    if (!customer || customer.role !== "customer") {
      return { error: "Customer account not found.", status: 404 };
    }
    if (!provider) return { error: "Selected provider is unavailable.", status: 404 };
    if (provider.userId === customer.id) {
      return { error: "You cannot book your own service listing.", status: 403 };
    }

    const reqType = input.requestType === "enquiry" ? "enquiry" : "booking";
    const { resolvedServiceName, priceINR } = resolveInitialBookingPrice(
      provider,
      input.serviceName
    );
    const breakdown = calculateCommission(priceINR);
    const now = new Date().toISOString();
    const booking: BookingRecord = {
      id: generateId("bkg"),
      bookingCode: buildBookingCode(),
      customerId: customer.id,
      customerName: customer.fullName,
      customerPhone: customer.phone,
      customerEmail: customer.email,
      providerId: provider.id,
      providerBusinessName: provider.businessName,
      categoryName: provider.categoryName,
      serviceName: resolvedServiceName,
      eventType: input.eventType.trim(),
      eventDate: input.eventDate,
      eventCity: input.eventCity.trim(),
      eventVenue: input.eventVenue?.trim() || "",
      guestCount: input.guestCount ? Number(input.guestCount) : undefined,
      notes: input.notes?.trim() || "",
      requestType: reqType,
      status: reqType === "enquiry" ? "enquiry" : "pending",
      totalDealAmount: breakdown.totalDealAmount,
      advanceAmount: 0,
      commissionRate: breakdown.commissionRate,
      commissionAmount: breakdown.commissionAmount,
      providerNetAmount: breakdown.providerNetAmount,
      paymentGatewayStatus: "ready_for_razorpay",
      createdAt: now,
      updatedAt: now,
    };
    db.bookings.push(booking);
    return { booking };
  });
}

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

function validateBookingTransition(params: {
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

export async function dbUpdateBooking(
  bookingId: string,
  actor: { userId: string; role: UserRole },
  body: {
    status?: BookingStatus;
    totalDealAmount?: number;
    advanceAmount?: number;
  }
): Promise<{ booking: BookingRecord } | { error: string; status: number }> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase, {
      includeContactFields: true,
    });
    const { data: bkgRow } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .maybeSingle();
    if (!bkgRow) return { error: "Booking not found.", status: 404 };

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
    if (error || !updatedRow) return { error: "Unable to update booking.", status: 500 };

    // Sync 2% commission ledger
    const { data: existingCom } = await supabase
      .from("commissions")
      .select("*")
      .eq("booking_id", bookingId)
      .maybeSingle();

    if (DEAL_ACTIVE_STATUSES.has(nextStatus) && nextDealAmount > 0) {
      const breakdown = calculateCommission(nextDealAmount);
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

  return updateDatabase((db) => {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return { error: "Booking not found.", status: 404 };
    const provider = db.providers.find((p) => p.id === booking.providerId);
    const isProviderOwner =
      actor.role === "provider" && provider?.userId === actor.userId;
    const isCustomerOwner =
      actor.role === "customer" && booking.customerId === actor.userId;
    const isAdmin = actor.role === "admin";

    if (!isProviderOwner && !isCustomerOwner && !isAdmin) {
      return { error: "Forbidden", status: 403 };
    }

    const validated = validateBookingTransition({
      actorRole: actor.role,
      isProviderOwner,
      isCustomerOwner,
      isAdmin,
      current: booking,
      body,
    });
    if ("error" in validated) return validated;

    const breakdown = calculateCommission(validated.nextDealAmount);
    booking.totalDealAmount = breakdown.totalDealAmount;
    booking.commissionRate = breakdown.commissionRate;
    booking.commissionAmount = breakdown.commissionAmount;
    booking.providerNetAmount = breakdown.providerNetAmount;
    booking.advanceAmount = validated.nextAdvanceAmount;
    booking.status = validated.nextStatus;
    booking.updatedAt = new Date().toISOString();

    const existingCommission = db.commissions.find(
      (c) => c.bookingId === booking.id
    );
    if (DEAL_ACTIVE_STATUSES.has(booking.status) && booking.totalDealAmount > 0) {
      const dealStatus = booking.status === "completed" ? "completed" : "active";
      if (existingCommission) {
        if (existingCommission.settlementStatus !== "settled") {
          existingCommission.totalDealAmount = breakdown.totalDealAmount;
          existingCommission.commissionAmount = breakdown.commissionAmount;
          existingCommission.providerNetAmount = breakdown.providerNetAmount;
        }
        existingCommission.dealStatus = dealStatus;
      } else {
        db.commissions.push({
          id: generateId("com"),
          bookingId: booking.id,
          bookingCode: booking.bookingCode,
          providerId: booking.providerId,
          providerBusinessName: booking.providerBusinessName,
          customerId: booking.customerId,
          customerName: booking.customerName,
          totalDealAmount: breakdown.totalDealAmount,
          commissionRate: breakdown.commissionRate,
          commissionAmount: breakdown.commissionAmount,
          providerNetAmount: breakdown.providerNetAmount,
          dealStatus,
          settlementStatus: "pending",
          recordedAt: new Date().toISOString(),
        });
      }
    } else if (existingCommission) {
      existingCommission.dealStatus = "cancelled";
    }

    return { booking };
  });
}

export async function dbRecordRazorpayOrder(
  bookingId: string,
  razorpayOrderId: string
): Promise<boolean> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const { error } = await supabase
      .from("bookings")
      .update({
        razorpay_order_id: razorpayOrderId,
        payment_gateway_status: "order_created",
        updated_at: new Date().toISOString(),
      })
      .eq("id", bookingId);
    return !error;
  }

  return updateDatabase((db) => {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return false;
    booking.razorpayOrderId = razorpayOrderId;
    booking.paymentGatewayStatus = "order_created";
    booking.updatedAt = new Date().toISOString();
    return true;
  });
}

export async function dbConfirmOnlinePayment(
  bookingId: string,
  razorpayOrderId: string,
  razorpayPaymentId: string
): Promise<{ booking: BookingRecord } | { error: string; status: number }> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase, {
      includeContactFields: true,
    });
    const { data: row } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .maybeSingle();
    if (!row) return { error: "Booking not found.", status: 404 };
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

    const { data: updatedRow, error } = await supabase
      .from("bookings")
      .update({
        status: nextStatus,
        payment_gateway_status: "paid_online",
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: razorpayPaymentId,
        updated_at: now,
      })
      .eq("id", bookingId)
      .select("*")
      .single();

    if (error || !updatedRow) {
      return { error: "Unable to record online payment.", status: 500 };
    }

    const breakdown = calculateCommission(current.totalDealAmount);
    const dealStatus = nextStatus === "completed" ? "completed" : "active";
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

  return updateDatabase((db) => {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return { error: "Booking not found.", status: 404 };
    if (booking.razorpayOrderId !== razorpayOrderId) {
      return { error: "Razorpay order mismatch.", status: 400 };
    }
    if (booking.status === "cancelled" || booking.status === "rejected") {
      return { error: "Cannot confirm payment on a closed booking.", status: 409 };
    }
    if (booking.paymentGatewayStatus === "paid_online") {
      return { booking };
    }

    booking.status = booking.status === "completed" ? "completed" : "confirmed";
    booking.paymentGatewayStatus = "paid_online";
    booking.razorpayOrderId = razorpayOrderId;
    booking.razorpayPaymentId = razorpayPaymentId;
    booking.updatedAt = new Date().toISOString();
    return { booking };
  });
}

export async function dbConfirmOnlinePaymentByOrder(
  razorpayOrderId: string,
  razorpayPaymentId: string
): Promise<boolean> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const { data: bkg } = await supabase
      .from("bookings")
      .select("id")
      .eq("razorpay_order_id", razorpayOrderId)
      .maybeSingle();
    if (!bkg) return false;
    const res = await dbConfirmOnlinePayment(
      String(bkg.id),
      razorpayOrderId,
      razorpayPaymentId
    );
    return !("error" in res);
  }

  const db = readDatabase();
  const bkg = db.bookings.find((b) => b.razorpayOrderId === razorpayOrderId);
  if (!bkg) return false;
  const res = await dbConfirmOnlinePayment(
    bkg.id,
    razorpayOrderId,
    razorpayPaymentId
  );
  return !("error" in res);
}

export async function dbGetSavedProviders(customerId: string): Promise<{
  savedProviderIds: string[];
  savedProviders: ProviderRecord[];
}> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase);
    const { data } = await supabase
      .from("saved_providers")
      .select("provider_id")
      .eq("customer_id", customerId);
    const ids = (data || []).map((r) => String(r.provider_id));
    const providers = maps.providers.filter(
      (p) => ids.includes(p.id) && p.approvalStatus === "approved"
    );
    return { savedProviderIds: ids, savedProviders: providers };
  }

  const db = readDatabase();
  const ids = db.savedProviders
    .filter((s) => s.customerId === customerId)
    .map((s) => s.providerId);
  const providers = db.providers.filter(
    (p) => ids.includes(p.id) && p.approvalStatus === "approved"
  );
  return { savedProviderIds: ids, savedProviders: providers };
}

export async function dbToggleSavedProvider(
  customerId: string,
  providerId: string,
  mode: "toggle" | "remove" = "toggle"
): Promise<{ saved: boolean } | { error: string; status: number }> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const { data: prov } = await supabase
      .from("providers")
      .select("id, approval_status")
      .eq("id", providerId)
      .maybeSingle();
    if (!prov || prov.approval_status !== "approved") {
      return { error: "Provider not found.", status: 404 };
    }

    const { data: existing } = await supabase
      .from("saved_providers")
      .select("id")
      .eq("customer_id", customerId)
      .eq("provider_id", providerId)
      .maybeSingle();
    if (existing) {
      const { error } = await supabase
        .from("saved_providers")
        .delete()
        .eq("id", existing.id);
      if (error) return { error: "Unable to update saved list.", status: 500 };
      return { saved: false };
    }
    if (mode === "remove") {
      return { saved: false };
    }
    const { error } = await supabase.from("saved_providers").insert({
      id: crypto.randomUUID(),
      customer_id: customerId,
      provider_id: providerId,
      created_at: new Date().toISOString(),
    });
    if (error) return { error: "Unable to save provider.", status: 500 };
    return { saved: true };
  }

  return updateDatabase((db) => {
    const prov = db.providers.find(
      (p) => p.id === providerId && p.approvalStatus === "approved"
    );
    if (!prov) return { error: "Provider not found.", status: 404 };

    const idx = db.savedProviders.findIndex(
      (s) => s.customerId === customerId && s.providerId === providerId
    );
    if (idx >= 0) {
      db.savedProviders.splice(idx, 1);
      return { saved: false };
    }
    if (mode === "remove") {
      return { saved: false };
    }
    db.savedProviders.push({
      id: generateId("sav"),
      customerId,
      providerId,
      createdAt: new Date().toISOString(),
    });
    return { saved: true };
  });
}

export async function dbGetReviews(opts: {
  providerId?: string | null;
  customerId?: string | null;
  includeHidden?: boolean;
}): Promise<ReviewRecord[]> {
  const maskPublic = !opts.includeHidden && !opts.customerId;
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase);
    let query = supabase
      .from("reviews")
      .select("*")
      .order("created_at", { ascending: false });
    if (opts.providerId) query = query.eq("provider_id", opts.providerId);
    if (opts.customerId) query = query.eq("customer_id", opts.customerId);
    if (!opts.includeHidden && !opts.customerId) {
      query = query.eq("is_visible", true);
    }
    const { data } = await query;
    return (data || []).map((r) =>
      mapReviewRow(r, maps.usersById, maps.providersById, maskPublic)
    );
  }

  const db = readDatabase();
  return db.reviews
    .filter((r) => {
      if (opts.providerId && r.providerId !== opts.providerId) return false;
      if (opts.customerId && r.customerId !== opts.customerId) return false;
      if (!opts.includeHidden && !opts.customerId && !r.isVisible) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) =>
      maskPublic
        ? { ...r, customerId: "", customerName: maskPublicCustomerName(r.customerName) }
        : r
    );
}

export async function dbCreateReview(
  customerId: string,
  input: { bookingId: string; rating: number; comment: string }
): Promise<{ review: ReviewRecord } | { error: string; status: number }> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase, {
      includeContactFields: true,
    });
    const { data: bkgRow } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", input.bookingId)
      .maybeSingle();
    if (!bkgRow) return { error: "Booking not found.", status: 404 };
    const booking = mapBookingRow(bkgRow, maps.usersById, maps.providersById);

    if (booking.customerId !== customerId) {
      return { error: "You can only review your own bookings.", status: 403 };
    }
    if (booking.status !== "completed") {
      return {
        error: "Reviews can only be submitted after a booking is marked completed.",
        status: 400,
      };
    }

    const { data: dup } = await supabase
      .from("reviews")
      .select("id")
      .eq("booking_id", booking.id)
      .maybeSingle();
    if (dup) {
      return { error: "You have already reviewed this booking.", status: 409 };
    }

    const { data: inserted, error } = await supabase
      .from("reviews")
      .insert({
        id: crypto.randomUUID(),
        booking_id: booking.id,
        customer_id: booking.customerId,
        provider_id: booking.providerId,
        rating: Math.round(input.rating),
        comment: input.comment.trim(),
        is_visible: true,
        created_at: new Date().toISOString(),
      })
      .select("*")
      .single();
    if (error || !inserted) return { error: "Unable to submit review.", status: 500 };

    const { data: provRevs } = await supabase
      .from("reviews")
      .select("rating")
      .eq("provider_id", booking.providerId)
      .eq("is_visible", true);
    const list = provRevs || [];
    const avg =
      list.length > 0
        ? Math.round(
            (list.reduce((s, r) => s + Number(r.rating), 0) / list.length) * 10
          ) / 10
        : 0;
    await supabase
      .from("providers")
      .update({ review_count: list.length, rating_avg: avg })
      .eq("id", booking.providerId);

    return {
      review: mapReviewRow(inserted, maps.usersById, maps.providersById),
    };
  }

  return updateDatabase((db) => {
    const booking = db.bookings.find((b) => b.id === input.bookingId);
    if (!booking) return { error: "Booking not found.", status: 404 };
    if (booking.customerId !== customerId) {
      return { error: "You can only review your own bookings.", status: 403 };
    }
    if (booking.status !== "completed") {
      return {
        error: "Reviews can only be submitted after a booking is marked completed.",
        status: 400,
      };
    }
    if (db.reviews.some((r) => r.bookingId === booking.id)) {
      return { error: "You have already reviewed this booking.", status: 409 };
    }

    const review: ReviewRecord = {
      id: generateId("rev"),
      bookingId: booking.id,
      customerId: booking.customerId,
      customerName: booking.customerName,
      providerId: booking.providerId,
      providerBusinessName: booking.providerBusinessName,
      rating: Math.round(input.rating),
      comment: input.comment.trim(),
      isVisible: true,
      createdAt: new Date().toISOString(),
    };
    db.reviews.push(review);

    const provider = db.providers.find((p) => p.id === booking.providerId);
    if (provider) {
      const visible = db.reviews.filter(
        (r) => r.providerId === provider.id && r.isVisible
      );
      const total = visible.reduce((acc, r) => acc + r.rating, 0);
      provider.reviewCount = visible.length;
      provider.ratingAvg =
        visible.length > 0 ? Math.round((total / visible.length) * 10) / 10 : 0;
    }

    return { review };
  });
}

export async function dbGetSupportTickets(actor: {
  userId: string;
  role: UserRole;
}): Promise<SupportTicketRecord[]> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    let query = supabase
      .from("support_tickets")
      .select("*")
      .order("created_at", { ascending: false });
    if (actor.role !== "admin") query = query.eq("user_id", actor.userId);
    const { data } = await query;
    return (data || []).map(mapTicketRow);
  }

  const db = readDatabase();
  const tickets =
    actor.role === "admin"
      ? db.supportTickets
      : db.supportTickets.filter((t) => t.userId === actor.userId);
  return [...tickets].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function dbCreateSupportTicket(input: {
  userId?: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  category?: SupportTicketRecord["category"];
  message: string;
}): Promise<SupportTicketRecord> {
  const now = new Date().toISOString();
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const { data, error } = await supabase
      .from("support_tickets")
      .insert({
        id: crypto.randomUUID(),
        user_id: input.userId || null,
        name: input.name.trim(),
        email: input.email.trim(),
        phone: input.phone?.trim() || "",
        subject: input.subject.trim(),
        category: input.category || "general",
        message: input.message.trim(),
        status: "open",
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();
    if (error || !data) {
      throw new Error(error?.message || "Unable to save support ticket.");
    }
    return mapTicketRow(data);
  }

  return updateDatabase((db) => {
    const created: SupportTicketRecord = {
      id: generateId("tkt"),
      userId: input.userId,
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone?.trim() || "",
      subject: input.subject.trim(),
      category: input.category || "general",
      message: input.message.trim(),
      status: "open",
      createdAt: now,
      updatedAt: now,
    };
    db.supportTickets.push(created);
    return created;
  });
}

export async function dbGetAdminOverview() {
  let users: UserRecord[];
  let categories: CategoryRecord[];
  let providers: ProviderRecord[];
  let bookings: BookingRecord[];
  let commissions: CommissionRecord[];
  let reviews: ReviewRecord[];
  let supportTickets: SupportTicketRecord[];

  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const maps = await fetchSupabaseHydrationMaps(supabase, {
      includeContactFields: true,
    });
    users = maps.users;
    categories = maps.categories;
    providers = maps.providers;

    const [bkgRes, comRes, revRes, tktRes] = await Promise.all([
      supabase.from("bookings").select("*").order("created_at", { ascending: false }),
      supabase.from("commissions").select("*").order("recorded_at", { ascending: false }),
      supabase.from("reviews").select("*").order("created_at", { ascending: false }),
      supabase.from("support_tickets").select("*").order("created_at", { ascending: false }),
    ]);

    bookings = (bkgRes.data || []).map((r) =>
      mapBookingRow(r, maps.usersById, maps.providersById)
    );
    const bookingsById = new Map(bookings.map((b) => [b.id, b]));
    commissions = (comRes.data || []).map((r) =>
      mapCommissionRow(r, bookingsById, maps.usersById, maps.providersById)
    );
    reviews = (revRes.data || []).map((r) =>
      mapReviewRow(r, maps.usersById, maps.providersById)
    );
    supportTickets = (tktRes.data || []).map(mapTicketRow);
  } else {
    const db = readDatabase();
    users = db.users;
    categories = [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder);
    providers = db.providers;
    bookings = [...db.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    commissions = [...db.commissions].sort((a, b) =>
      b.recordedAt.localeCompare(a.recordedAt)
    );
    reviews = [...db.reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    supportTickets = [...db.supportTickets].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  const customers = users.filter((u) => u.role === "customer").map(toSafeUser);
  const providerUsers = users.filter((u) => u.role === "provider").map(toSafeUser);
  const activeCommissions = commissions.filter((c) => c.dealStatus !== "cancelled");
  const totalDealValue = activeCommissions.reduce((s, c) => s + c.totalDealAmount, 0);
  const totalCommissionRevenue = activeCommissions.reduce(
    (s, c) => s + c.commissionAmount,
    0
  );
  const settledCommission = activeCommissions
    .filter((c) => c.settlementStatus === "settled")
    .reduce((s, c) => s + c.commissionAmount, 0);

  const categoryStats = categories.map((cat) => ({
    name: cat.name,
    slug: cat.slug,
    providerCount: providers.filter((p) => p.categorySlug === cat.slug).length,
    bookingCount: bookings.filter(
      (b) => b.categoryName.toLowerCase() === cat.name.toLowerCase()
    ).length,
  }));

  return {
    stats: {
      totalCustomers: customers.length,
      totalProviders: providers.length,
      approvedProviders: providers.filter((p) => p.approvalStatus === "approved")
        .length,
      pendingProviders: providers.filter((p) => p.approvalStatus === "pending").length,
      totalBookings: bookings.length,
      successfulDeals: activeCommissions.length,
      totalDealValue,
      totalCommissionRevenue,
      settledCommission,
      openTickets: supportTickets.filter((t) => t.status !== "resolved").length,
    },
    categoryStats,
    customers,
    providerUsers,
    providers,
    categories,
    bookings,
    commissions,
    reviews,
    supportTickets,
  };
}

export async function dbRunAdminAction(body: {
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
}): Promise<{ message: string } | { error: string; status: number }> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    switch (body.action) {
      case "provider_approval": {
        if (!body.providerId || !body.approvalStatus) {
          return { error: "Provider or approval status missing.", status: 400 };
        }
        const { error } = await supabase
          .from("providers")
          .update({ approval_status: body.approvalStatus })
          .eq("id", body.providerId);
        if (error) return { error: "Unable to update approval status.", status: 500 };
        return { message: `Provider marked as ${body.approvalStatus}.` };
      }
      case "provider_featured": {
        if (!body.providerId) return { error: "Provider not found.", status: 404 };
        const { error } = await supabase
          .from("providers")
          .update({ is_featured: Boolean(body.isFeatured) })
          .eq("id", body.providerId);
        if (error) return { error: "Unable to update featured status.", status: 500 };
        return { message: "Featured status updated." };
      }
      case "toggle_user_active": {
        if (!body.userId) return { error: "User ID missing.", status: 400 };
        const { data: user } = await supabase
          .from("users")
          .select("is_active, role")
          .eq("id", body.userId)
          .maybeSingle();
        if (!user || user.role === "admin") {
          return { error: "Cannot modify this user.", status: 400 };
        }
        const nextActive = !Boolean(user.is_active);
        const { error } = await supabase
          .from("users")
          .update({ is_active: nextActive })
          .eq("id", body.userId);
        if (error) return { error: "Unable to update user account.", status: 500 };
        return { message: `Account ${nextActive ? "activated" : "suspended"}.` };
      }
      case "add_category": {
        if (!body.categoryName?.trim() || !body.categoryDescription?.trim()) {
          return { error: "Category name and description are required.", status: 400 };
        }
        const slug = body.categoryName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
        if (!slug) {
          return { error: "Invalid category name.", status: 400 };
        }
        const { data: dup } = await supabase
          .from("categories")
          .select("id")
          .eq("slug", slug)
          .maybeSingle();
        if (dup) return { error: "Category already exists.", status: 409 };
        const { count } = await supabase
          .from("categories")
          .select("*", { count: "exact", head: true });
        const { error } = await supabase.from("categories").insert({
          id: crypto.randomUUID(),
          name: body.categoryName.trim(),
          slug,
          description: body.categoryDescription.trim(),
          image_url: body.categoryImageUrl || "/images/service-decoration.jpg",
          icon_name: "Sparkles",
          is_popular: true,
          sort_order: (count || 0) + 1,
        });
        if (error) return { error: "Unable to create category.", status: 500 };
        return { message: "Category created." };
      }
      case "delete_category": {
        if (!body.categoryId) return { error: "Category ID missing.", status: 400 };
        const { data: cat } = await supabase
          .from("categories")
          .select("id, slug")
          .eq("id", body.categoryId)
          .maybeSingle();
        if (!cat) return { error: "Category not found.", status: 404 };
        const { count: usedCount } = await supabase
          .from("providers")
          .select("*", { count: "exact", head: true })
          .eq("category_slug", cat.slug);
        if ((usedCount ?? 0) > 0) {
          return {
            error: "Cannot remove a category that still has providers assigned.",
            status: 409,
          };
        }
        const { error } = await supabase
          .from("categories")
          .delete()
          .eq("id", body.categoryId);
        if (error) return { error: "Unable to remove category.", status: 500 };
        return { message: "Category removed." };
      }
      case "settle_commission": {
        if (!body.commissionId || !body.settlementStatus) {
          return { error: "Commission record not found.", status: 404 };
        }
        const { data: comRow } = await supabase
          .from("commissions")
          .select("id, deal_status")
          .eq("id", body.commissionId)
          .maybeSingle();
        if (!comRow) return { error: "Commission record not found.", status: 404 };
        if (comRow.deal_status === "cancelled" && body.settlementStatus === "settled") {
          return { error: "Cannot mark a cancelled deal as settled.", status: 400 };
        }
        const { error } = await supabase
          .from("commissions")
          .update({
            settlement_status: body.settlementStatus,
            settled_at:
              body.settlementStatus === "settled"
                ? new Date().toISOString()
                : null,
          })
          .eq("id", body.commissionId);
        if (error) return { error: "Unable to update commission status.", status: 500 };
        return { message: `Commission status updated to ${body.settlementStatus}.` };
      }
      case "toggle_review": {
        if (!body.reviewId) return { error: "Review ID missing.", status: 400 };
        const { data: rev } = await supabase
          .from("reviews")
          .select("is_visible, provider_id")
          .eq("id", body.reviewId)
          .maybeSingle();
        if (!rev) return { error: "Review not found.", status: 404 };
        const { error: revErr } = await supabase
          .from("reviews")
          .update({ is_visible: !Boolean(rev.is_visible) })
          .eq("id", body.reviewId);
        if (revErr) return { error: "Unable to update review.", status: 500 };
        const { data: visibleRevs } = await supabase
          .from("reviews")
          .select("rating")
          .eq("provider_id", rev.provider_id)
          .eq("is_visible", true);
        const list = visibleRevs || [];
        const avg =
          list.length > 0
            ? Math.round(
                (list.reduce((s, r) => s + Number(r.rating), 0) / list.length) *
                  10
              ) / 10
            : 0;
        await supabase
          .from("providers")
          .update({ review_count: list.length, rating_avg: avg })
          .eq("id", rev.provider_id);
        return { message: "Review visibility updated." };
      }
      case "update_ticket": {
        if (!body.ticketId) return { error: "Ticket ID missing.", status: 400 };
        const updates: Record<string, unknown> = {
          updated_at: new Date().toISOString(),
        };
        if (body.ticketStatus) updates.status = body.ticketStatus;
        if (typeof body.adminNotes === "string") updates.admin_notes = body.adminNotes;
        const { error } = await supabase
          .from("support_tickets")
          .update(updates)
          .eq("id", body.ticketId);
        if (error) return { error: "Unable to update support ticket.", status: 500 };
        return { message: "Support ticket updated." };
      }
      default:
        return { error: "Unsupported admin action.", status: 400 };
    }
  }

  return updateDatabase((db) => {
    switch (body.action) {
      case "provider_approval": {
        const provider = db.providers.find((p) => p.id === body.providerId);
        if (!provider || !body.approvalStatus) {
          return { error: "Provider or approval status missing.", status: 400 };
        }
        provider.approvalStatus = body.approvalStatus;
        return { message: `Provider marked as ${body.approvalStatus}.` };
      }
      case "provider_featured": {
        const provider = db.providers.find((p) => p.id === body.providerId);
        if (!provider) return { error: "Provider not found.", status: 404 };
        provider.isFeatured = Boolean(body.isFeatured);
        return { message: "Featured status updated." };
      }
      case "toggle_user_active": {
        const user = db.users.find((u) => u.id === body.userId);
        if (!user || user.role === "admin") {
          return { error: "Cannot modify this user.", status: 400 };
        }
        user.isActive = !user.isActive;
        return { message: `Account ${user.isActive ? "activated" : "suspended"}.` };
      }
      case "add_category": {
        if (!body.categoryName?.trim() || !body.categoryDescription?.trim()) {
          return { error: "Category name and description are required.", status: 400 };
        }
        const slug = body.categoryName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
        if (db.categories.some((c) => c.slug === slug)) {
          return { error: "Category already exists.", status: 409 };
        }
        db.categories.push({
          id: generateId("cat"),
          name: body.categoryName.trim(),
          slug,
          description: body.categoryDescription.trim(),
          imageUrl: body.categoryImageUrl || "/images/service-decoration.jpg",
          iconName: "Sparkles",
          isPopular: true,
          sortOrder: db.categories.length + 1,
        });
        return { message: "Category created." };
      }
      case "delete_category": {
        const idx = db.categories.findIndex((c) => c.id === body.categoryId);
        if (idx === -1) return { error: "Category not found.", status: 404 };
        db.categories.splice(idx, 1);
        return { message: "Category removed." };
      }
      case "settle_commission": {
        const com = db.commissions.find((c) => c.id === body.commissionId);
        if (!com || !body.settlementStatus) {
          return { error: "Commission record not found.", status: 404 };
        }
        com.settlementStatus = body.settlementStatus;
        if (body.settlementStatus === "settled") {
          com.settledAt = new Date().toISOString();
        }
        return { message: `Commission status updated to ${body.settlementStatus}.` };
      }
      case "toggle_review": {
        const rev = db.reviews.find((r) => r.id === body.reviewId);
        if (!rev) return { error: "Review not found.", status: 404 };
        rev.isVisible = !rev.isVisible;
        const provider = db.providers.find((p) => p.id === rev.providerId);
        if (provider) {
          const visible = db.reviews.filter(
            (r) => r.providerId === provider.id && r.isVisible
          );
          const sum = visible.reduce((acc, r) => acc + r.rating, 0);
          provider.reviewCount = visible.length;
          provider.ratingAvg =
            visible.length > 0 ? Math.round((sum / visible.length) * 10) / 10 : 0;
        }
        return { message: "Review visibility updated." };
      }
      case "update_ticket": {
        const tkt = db.supportTickets.find((t) => t.id === body.ticketId);
        if (!tkt) return { error: "Ticket not found.", status: 404 };
        if (body.ticketStatus) tkt.status = body.ticketStatus;
        if (typeof body.adminNotes === "string") tkt.adminNotes = body.adminNotes;
        tkt.updatedAt = new Date().toISOString();
        return { message: "Support ticket updated." };
      }
      default:
        return { error: "Unsupported admin action.", status: 400 };
    }
  });
}

export async function dbGetHealthDiagnostics() {
  const supabaseActive = isSupabaseConfigured();
  const categories = await dbGetCategories();
  const providers = await dbGetProviders({ includeUnapproved: true });
  return {
    status: "ok",
    backendEngine: supabaseActive ? "supabase_postgresql" : "local_json_store",
    storageEngine: supabaseActive ? "supabase_storage_ready" : "local_public_uploads",
    counts: {
      categories: categories.length,
      providers: providers.length,
      approvedProviders: providers.filter((p) => p.approvalStatus === "approved").length,
    },
    timestamp: new Date().toISOString(),
  };
}
