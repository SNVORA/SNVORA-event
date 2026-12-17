import crypto from "node:crypto";
import { SupabaseClient } from "@supabase/supabase-js";
import {
  hashPasswordAsync,
  runDummyPasswordCheck,
  toSafeUser,
  verifyPasswordAsync,
} from "@/lib/auth";
import {
  confirmSupabaseAuthEmail,
  provisionSupabaseAuthUser,
  signInWithSupabaseAuth,
  updateSupabaseAuthEmail,
  updateSupabaseAuthPasswordAndRevokeSessions,
} from "@/lib/supabase-auth";
import {
  AuthTokenPurpose,
  computeTokenExpiry,
  generateRawAuthToken,
  hashAuthToken,
  isStoredTokenValid,
} from "@/lib/tokens";
import { calculateCommission } from "@/lib/commission";
import {
  generateId,
  readDatabase,
  updateDatabase,
} from "@/lib/db/store";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/db/supabase-client";
import {
  buildBookingCode,
  confirmOnlinePaymentWithSupabase,
  createBookingWithSupabase,
  DEAL_ACTIVE_STATUSES,
  fetchScopedMaps,
  mapBookingRow,
  mapCategoryRow,
  mapProviderRow,
  mapUserRow,
  resolveInitialBookingPrice,
  scopeForBookingRows,
  type DbRow,
  updateBookingWithSupabase,
  USER_CONTACT_COLUMNS,
  validateBookingTransition,
} from "./booking-supabase";
import {
  ApprovalStatus,
  BookingRecord,
  BookingStatus,
  CategoryRecord,
  CommissionRecord,
  ProviderRecord,
  ProviderServicePackage,
  ReviewRecord,
  SafeUser,
  SettlementStatus,
  SupportTicketRecord,
  UserRecord,
  UserRole,
} from "@/types";

function getDbClientOrThrowLocal(): SupabaseClient | null {
  const supabase = getSupabaseAdmin();
  if (!supabase && process.env.NODE_ENV === "production") {
    throw new Error(
      "Supabase is not configured. Production deployments require NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return supabase;
}

function maskPublicCustomerName(fullName?: string): string {
  const parts = (fullName || "Customer").trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || "Verified Customer";
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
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

// Demo data is no longer inserted into Supabase at runtime. Production data comes
// from supabase/schema.sql + supabase/seed-categories.sql, and the first admin is
// created with `npm run create-admin` (see README). The demo seed in seed-data.ts
// only feeds the local JSON store used for development without Supabase.

/** Strips characters that have special meaning inside a PostgREST .or()/ilike filter. */
function sanitizeSearchTerm(term: string): string {
  return term.replace(/[%_\\,()*"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export async function dbGetCategories(): Promise<CategoryRecord[]> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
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
  limit?: number;
  offset?: number;
  featuredOnly?: boolean;
}): Promise<ProviderRecord[]> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    // Filtering, ordering and paging happen in SQL, and only providers on this page
    // (plus their owners) are loaded.
    let query = supabase.from("providers").select("*");
    if (!filters?.includeUnapproved) query = query.eq("approval_status", "approved");
    if (filters?.category) query = query.eq("category_slug", filters.category.toLowerCase());
    if (filters?.city) {
      const city = sanitizeSearchTerm(filters.city);
      if (city) query = query.ilike("city", city);
    }
    if (filters?.maxPrice && filters.maxPrice > 0) {
      query = query.lte("starting_price", filters.maxPrice);
    }
    if (filters?.minRating && filters.minRating > 0) {
      query = query.gte("rating_avg", filters.minRating);
    }
    if (filters?.availableOnly) query = query.eq("is_available", true);
    if (filters?.featuredOnly) query = query.eq("is_featured", true);
    if (filters?.q) {
      const q = sanitizeSearchTerm(filters.q);
      if (q) {
        query = query.or(
          `business_name.ilike.%${q}%,description.ilike.%${q}%,city.ilike.%${q}%,category_slug.ilike.%${q}%`
        );
      }
    }

    const limit = Math.min(200, Math.max(1, Math.floor(filters?.limit ?? 60)));
    const offset = Math.max(0, Math.floor(filters?.offset ?? 0));
    const { data, error } = await query
      .order("is_featured", { ascending: false })
      .order("rating_avg", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) {
      console.error("Provider query error:", error.message);
      return [];
    }

    const maps = await fetchScopedMaps(supabase, {
      providerRows: (data || []) as DbRow[],
    });
    return maps.providers;
  }

  const providers = readDatabase().providers;
  const limit = Math.min(200, Math.max(1, Math.floor(filters?.limit ?? 60)));
  const offset = Math.max(0, Math.floor(filters?.offset ?? 0));
  return providers
    .filter((p) => {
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
      if (filters?.featuredOnly && !p.isFeatured) return false;
      if (filters?.q) {
        const q = filters.q.toLowerCase();
        const hay = `${p.businessName} ${p.categoryName} ${p.city} ${p.description} ${p.ownerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort(
      (a, b) =>
        Number(b.isFeatured) - Number(a.isFeatured) ||
        b.ratingAvg - a.ratingAvg ||
        b.createdAt.localeCompare(a.createdAt)
    )
    .slice(offset, offset + limit);
}

/** Lightweight id/date lists for sitemap.xml (no full provider hydration). */
export async function dbGetSitemapEntries(): Promise<{
  categorySlugs: string[];
  providers: { id: string; updatedAt: string }[];
}> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const [cats, provs] = await Promise.all([
      supabase.from("categories").select("slug"),
      supabase
        .from("providers")
        .select("id, updated_at, created_at")
        .eq("approval_status", "approved")
        .limit(5000),
    ]);
    return {
      categorySlugs: (cats.data || []).map((c) => String(c.slug)),
      providers: (provs.data || []).map((p) => ({
        id: String(p.id),
        updatedAt: String(p.updated_at || p.created_at),
      })),
    };
  }
  const db = readDatabase();
  return {
    categorySlugs: db.categories.map((c) => c.slug),
    providers: db.providers
      .filter((p) => p.approvalStatus === "approved")
      .map((p) => ({ id: p.id, updatedAt: p.createdAt })),
  };
}

export async function dbGetProviderWithReviews(id: string): Promise<{
  provider: ProviderRecord | null;
  reviews: ReviewRecord[];
}> {
  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const [provRes, revRes] = await Promise.all([
      supabase.from("providers").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("reviews")
        .select("*")
        .eq("provider_id", id)
        .eq("is_visible", true)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (!provRes.data) return { provider: null, reviews: [] };
    const revRows = (revRes.data || []) as DbRow[];
    const maps = await fetchScopedMaps(supabase, {
      providerRows: [provRes.data as DbRow],
      userIds: revRows.map((r) => String(r.customer_id)),
    });
    const provider = maps.providersById.get(id) || null;
    const reviews = revRows.map((r) =>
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
    const { data: userRow } = await supabase
      .from("users")
      .select(
        "id, auth_user_id, full_name, email, phone, role, city, avatar_url, is_active, email_verified_at, token_version, created_at"
      )
      .eq("id", userId)
      .maybeSingle();
    if (!userRow || !userRow.is_active) return { user: null, provider: null };
    const user = mapUserRow(userRow);
    let provider: ProviderRecord | null = null;
    if (user.role === "provider") {
      const { data: provRow } = await supabase
        .from("providers")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (provRow) {
        const maps = await fetchScopedMaps(supabase, {
          providerRows: [provRow as DbRow],
        });
        provider = maps.providers[0] || null;
      }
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

export async function dbAuthenticateUser(
  email: string,
  password: string
): Promise<
  | { ok: true; user: UserRecord }
  | { ok: false; reason: "invalid" | "suspended" }
> {
  const normalized = email.trim().toLowerCase();
  const user = await dbFindUserByEmail(normalized);
  if (!user) {
    await runDummyPasswordCheck(password);
    return { ok: false, reason: "invalid" };
  }
  if (!user.isActive) {
    return { ok: false, reason: "suspended" };
  }

  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    // 1) Already linked to Supabase Auth: verify via Supabase Auth
    if (user.authUserId) {
      const supaRes = await signInWithSupabaseAuth(normalized, password);
      if (supaRes.ok) {
        if (supaRes.emailConfirmed && !user.emailVerified) {
          const verifiedAt = new Date().toISOString();
          await supabase
            .from("users")
            .update({ email_verified_at: verifiedAt })
            .eq("id", user.id);
          user.emailVerified = true;
        }
        return { ok: true, user };
      }
      return { ok: false, reason: "invalid" };
    }

    // 2) Pre-migration user with scrypt hash in public.users.password_hash:
    // verify scrypt hash once and seamlessly migrate credentials to Supabase Auth.
    const legacyValid = await verifyPasswordAsync(password, user.passwordHash);
    if (!legacyValid) {
      return { ok: false, reason: "invalid" };
    }

    const provisioned = await provisionSupabaseAuthUser({
      email: normalized,
      password,
      fullName: user.fullName,
      role: user.role,
      emailConfirmed: true,
    });
    if ("authUserId" in provisioned) {
      const verifiedAt = new Date().toISOString();
      await supabase
        .from("users")
        .update({
          auth_user_id: provisioned.authUserId,
          email_verified_at: user.emailVerified ? undefined : verifiedAt,
          updated_at: verifiedAt,
        })
        .eq("id", user.id);
      user.authUserId = provisioned.authUserId;
      user.emailVerified = true;
    }
    return { ok: true, user };
  }

  const valid = await verifyPasswordAsync(password, user.passwordHash);
  if (!valid) return { ok: false, reason: "invalid" };
  return { ok: true, user };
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
}): Promise<
  | { user: UserRecord; alreadyExists: false }
  | { alreadyExists: true; email: string }
  | { error: string; status: number }
> {
  const email = input.email.trim().toLowerCase();
  const existing = await dbFindUserByEmail(email);
  if (existing) {
    // Run dummy scrypt work to avoid timing differences and signal caller to send
    // "you already have an account" email instead of returning HTTP 409.
    await runDummyPasswordCheck(input.password);
    return { alreadyExists: true, email };
  }

  const passwordHash = await hashPasswordAsync(input.password);
  const now = new Date().toISOString();
  const supabase = getDbClientOrThrowLocal();

  if (supabase) {
    let matchedCategory: CategoryRecord | undefined;
    if (input.role === "provider") {
      const cats = await dbGetCategories();
      matchedCategory = cats.find((c) => c.slug === input.categorySlug);
      if (!matchedCategory) {
        return { error: "Selected service category does not exist.", status: 400 };
      }
    }

    const authProvisioned = await provisionSupabaseAuthUser({
      email,
      password: input.password,
      fullName: input.fullName,
      role: input.role,
      // New accounts start unverified; verify-email flips email_confirm=true + email_verified_at.
      emailConfirmed: false,
    });
    if ("error" in authProvisioned) {
      console.error("Supabase Auth provision error:", authProvisioned.error);
      return { error: "Unable to create account. Please try again.", status: 500 };
    }

    const userId = crypto.randomUUID();
    const { data: userRow, error: userErr } = await supabase
      .from("users")
      .insert({
        id: userId,
        auth_user_id: authProvisioned.authUserId,
        full_name: input.fullName,
        email,
        phone: input.phone,
        password_hash: passwordHash,
        role: input.role,
        city: input.city,
        is_active: true,
        email_verified_at: null,
        token_version: 1,
        created_at: now,
      })
      .select(
        "id, auth_user_id, full_name, email, phone, role, city, avatar_url, is_active, email_verified_at, token_version, created_at"
      )
      .single();

    if (userErr || !userRow) {
      await supabase.auth.admin.deleteUser(authProvisioned.authUserId).catch(() => {});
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
        await supabase.auth.admin.deleteUser(authProvisioned.authUserId).catch(() => {});
        return {
          error: "Unable to create provider profile. Please verify your details.",
          status: 500,
        };
      }
    }

    return { user: mapUserRow(userRow), alreadyExists: false };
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
      emailVerified: false,
      tokenVersion: 1,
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

  return { user: createdUser, alreadyExists: false };
}

export async function dbIssueAuthToken(
  userId: string,
  purpose: AuthTokenPurpose
): Promise<string | null> {
  const rawToken = generateRawAuthToken();
  const tokenHash = hashAuthToken(rawToken);
  const expiresAt = computeTokenExpiry(purpose);
  const now = new Date().toISOString();

  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    // Invalidate older unused tokens for this user + purpose
    await supabase
      .from("auth_tokens")
      .update({ used_at: now })
      .eq("user_id", userId)
      .eq("purpose", purpose)
      .is("used_at", null);

    const { error } = await supabase.from("auth_tokens").insert({
      id: crypto.randomUUID(),
      user_id: userId,
      purpose,
      token_hash: tokenHash,
      expires_at: expiresAt,
      created_at: now,
    });
    if (error) {
      console.error("Auth token insert error:", error.message);
      return null;
    }
    return rawToken;
  }

  return updateDatabase((db) => {
    if (!db.authTokens) db.authTokens = [];
    for (const t of db.authTokens) {
      if (t.userId === userId && t.purpose === purpose && !t.usedAt) {
        t.usedAt = now;
      }
    }
    db.authTokens.push({
      id: generateId("tok"),
      userId,
      purpose,
      tokenHash,
      expiresAt,
      usedAt: null,
      createdAt: now,
    });
    return rawToken;
  });
}

export async function dbConsumePasswordResetToken(
  rawToken: string,
  newPassword: string
): Promise<{ ok: true } | { error: string; status: number }> {
  const tokenHash = hashAuthToken(rawToken);
  const now = new Date().toISOString();
  const newHash = await hashPasswordAsync(newPassword);

  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const { data: tok } = await supabase
      .from("auth_tokens")
      .select("id, user_id, purpose, token_hash, expires_at, used_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    const check = isStoredTokenValid(
      tok
        ? {
            tokenHash: String(tok.token_hash),
            purpose: tok.purpose as AuthTokenPurpose,
            expiresAt: String(tok.expires_at),
            usedAt: tok.used_at ? String(tok.used_at) : null,
          }
        : null,
      rawToken,
      "password_reset"
    );
    if (!check.valid) {
      return {
        error:
          check.reason === "expired"
            ? "This password reset link has expired (30-minute limit). Please request a new one."
            : "This password reset link is invalid or has already been used.",
        status: 400,
      };
    }

    const { data: claimed } = await supabase
      .from("auth_tokens")
      .update({ used_at: now })
      .eq("id", tok!.id)
      .is("used_at", null)
      .select("user_id")
      .maybeSingle();
    if (!claimed) {
      return { error: "This reset link has already been used.", status: 400 };
    }

    const { data: userRow } = await supabase
      .from("users")
      .select("*")
      .eq("id", claimed.user_id)
      .maybeSingle();
    if (!userRow) return { error: "Account not found.", status: 404 };
    const user = mapUserRow(userRow);

    const minLen = user.role === "admin" ? 10 : 8;
    if (newPassword.length < minLen || newPassword.length > 128) {
      return {
        error: `Password must be between ${minLen} and 128 characters.`,
        status: 400,
      };
    }

    let authUserId = user.authUserId;
    if (!authUserId) {
      const provisioned = await provisionSupabaseAuthUser({
        email: user.email,
        password: newPassword,
        fullName: user.fullName,
        role: user.role,
        emailConfirmed: true,
      });
      if ("authUserId" in provisioned) authUserId = provisioned.authUserId;
    } else {
      await updateSupabaseAuthPasswordAndRevokeSessions(authUserId, newPassword, true);
    }

    const nextVersion = (user.tokenVersion ?? 1) + 1;
    await supabase
      .from("users")
      .update({
        auth_user_id: authUserId,
        password_hash: newHash,
        token_version: nextVersion,
        email_verified_at: userRow.email_verified_at || now,
        updated_at: now,
      })
      .eq("id", user.id);

    return { ok: true };
  }

  return updateDatabase((db) => {
    const list = db.authTokens || [];
    const tok = list.find((t) => t.tokenHash === tokenHash);
    const check = isStoredTokenValid(tok, rawToken, "password_reset");
    if (!check.valid || !tok) {
      return { error: "This password reset link is invalid or expired.", status: 400 };
    }
    const user = db.users.find((u) => u.id === tok.userId);
    if (!user) return { error: "Account not found.", status: 404 };
    const minLen = user.role === "admin" ? 10 : 8;
    if (newPassword.length < minLen || newPassword.length > 128) {
      return {
        error: `Password must be between ${minLen} and 128 characters.`,
        status: 400,
      };
    }
    tok.usedAt = now;
    user.passwordHash = newHash;
    user.tokenVersion = (user.tokenVersion ?? 1) + 1;
    user.emailVerified = true;
    return { ok: true };
  });
}

export async function dbConsumeEmailVerificationToken(
  rawToken: string
): Promise<{ ok: true; email: string } | { error: string; status: number }> {
  const tokenHash = hashAuthToken(rawToken);
  const now = new Date().toISOString();

  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const { data: tok } = await supabase
      .from("auth_tokens")
      .select("id, user_id, purpose, token_hash, expires_at, used_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    const check = isStoredTokenValid(
      tok
        ? {
            tokenHash: String(tok.token_hash),
            purpose: tok.purpose as AuthTokenPurpose,
            expiresAt: String(tok.expires_at),
            usedAt: tok.used_at ? String(tok.used_at) : null,
          }
        : null,
      rawToken,
      "email_verify"
    );
    if (!check.valid) {
      return {
        error:
          check.reason === "expired"
            ? "This verification link has expired. Request a new verification email."
            : "This verification link is invalid or has already been used.",
        status: 400,
      };
    }

    const { data: claimed } = await supabase
      .from("auth_tokens")
      .update({ used_at: now })
      .eq("id", tok!.id)
      .is("used_at", null)
      .select("user_id")
      .maybeSingle();
    if (!claimed) {
      return { error: "This verification link has already been used.", status: 400 };
    }

    const { data: userRow } = await supabase
      .from("users")
      .select("id, auth_user_id, email")
      .eq("id", claimed.user_id)
      .maybeSingle();
    if (!userRow) return { error: "Account not found.", status: 404 };

    if (userRow.auth_user_id) {
      await confirmSupabaseAuthEmail(String(userRow.auth_user_id));
    }

    await supabase
      .from("users")
      .update({ email_verified_at: now, updated_at: now })
      .eq("id", userRow.id);

    return { ok: true, email: String(userRow.email) };
  }

  return updateDatabase((db) => {
    const list = db.authTokens || [];
    const tok = list.find((t) => t.tokenHash === tokenHash);
    const check = isStoredTokenValid(tok, rawToken, "email_verify");
    if (!check.valid || !tok) {
      return { error: "This verification link is invalid or expired.", status: 400 };
    }
    const user = db.users.find((u) => u.id === tok.userId);
    if (!user) return { error: "Account not found.", status: 404 };
    tok.usedAt = now;
    user.emailVerified = true;
    return { ok: true, email: user.email };
  });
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
): Promise<{ user: UserRecord } | { error: string; status: number }> {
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
      if (!body.currentPassword) {
        return {
          error: "Current password is required to change email or password.",
          status: 400,
        };
      }
      let currentValid = false;
      if (user.authUserId) {
        const supaRes = await signInWithSupabaseAuth(user.email, body.currentPassword);
        currentValid = supaRes.ok;
      } else {
        currentValid = await verifyPasswordAsync(body.currentPassword, user.passwordHash);
      }
      if (!currentValid) {
        return {
          error: "Current password is required to change email or password.",
          status: 400,
        };
      }
    }

    let authUserId = user.authUserId;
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
      if (authUserId) {
        const synced = await updateSupabaseAuthEmail(authUserId, normalizedEmail);
        if (!synced) {
          return { error: "Unable to update login email.", status: 500 };
        }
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
      updates.token_version = (user.tokenVersion ?? 1) + 1;

      if (!authUserId) {
        const provisioned = await provisionSupabaseAuthUser({
          email: (updates.email as string) || user.email,
          password: body.newPassword,
          fullName: (updates.full_name as string) || user.fullName,
          role: user.role,
          emailConfirmed: true,
        });
        if ("authUserId" in provisioned) {
          authUserId = provisioned.authUserId;
          updates.auth_user_id = authUserId;
        }
      } else {
        await updateSupabaseAuthPasswordAndRevokeSessions(authUserId, body.newPassword, true);
      }
    }

    const { data: updated, error } = await supabase
      .from("users")
      .update(updates)
      .eq("id", userId)
      .select(
        "id, auth_user_id, full_name, email, phone, role, city, avatar_url, is_active, email_verified_at, token_version, created_at"
      )
      .single();
    if (error || !updated) return { error: "Unable to update account.", status: 500 };
    return { user: mapUserRow(updated) };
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
      user.tokenVersion = (user.tokenVersion ?? 1) + 1;
    }
    return { user };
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
    const { data: ownRow } = await supabase
      .from("providers")
      .select("id, user_id")
      .eq("id", providerId)
      .maybeSingle();
    if (!ownRow) return { error: "Provider not found.", status: 404 };
    if (actor.role !== "admin" && String(ownRow.user_id) !== actor.userId) {
      return { error: "Forbidden", status: 403 };
    }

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
    const maps = await fetchScopedMaps(supabase, { providerRows: [updated as DbRow] });
    return { provider: maps.providers[0] };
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
    // Only this actor's rows are queried; admins get the most recent page.
    const MAX_ROWS = 500;
    let providerId: string | null = null;
    if (actor.role === "provider") {
      const { data: prov } = await supabase
        .from("providers")
        .select("id")
        .eq("user_id", actor.userId)
        .maybeSingle();
      if (!prov) return { bookings: [], commissions: [] };
      providerId = String(prov.id);
    }

    let bookingQuery = supabase
      .from("bookings")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(MAX_ROWS);
    if (actor.role === "customer") bookingQuery = bookingQuery.eq("customer_id", actor.userId);
    if (providerId) bookingQuery = bookingQuery.eq("provider_id", providerId);

    let commissionQuery = supabase
      .from("commissions")
      .select("*")
      .order("recorded_at", { ascending: false })
      .limit(MAX_ROWS);
    if (providerId) commissionQuery = commissionQuery.eq("provider_id", providerId);

    const wantsCommissions = actor.role !== "customer";
    const [bkgRes, comRes] = await Promise.all([
      bookingQuery,
      wantsCommissions
        ? commissionQuery
        : Promise.resolve({ data: [] as DbRow[] }),
    ]);
    const bookingRows = (bkgRes.data || []) as DbRow[];
    const commissionRows = (comRes.data || []) as DbRow[];

    const maps = await fetchScopedMaps(supabase, {
      providerIds: [
        ...bookingRows.map((r) => String(r.provider_id)),
        ...commissionRows.map((r) => String(r.provider_id)),
      ],
      userIds: [
        ...bookingRows.map((r) => String(r.customer_id)),
        ...commissionRows.map((r) => String(r.customer_id)),
      ],
      includeContactFields: true,
    });
    const bookings = bookingRows.map((r) =>
      mapBookingRow(r, maps.usersById, maps.providersById)
    );
    const bookingsById = new Map(bookings.map((b) => [b.id, b]));
    const commissions = commissionRows.map((r) =>
      mapCommissionRow(r, bookingsById, maps.usersById, maps.providersById)
    );
    return { bookings, commissions };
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
    const { data } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .maybeSingle();
    if (!data) return null;
    const maps = await fetchScopedMaps(supabase, scopeForBookingRows([data as DbRow]));
    return mapBookingRow(data, maps.usersById, maps.providersById);
  }
  const db = readDatabase();
  return db.bookings.find((b) => b.id === bookingId) || null;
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
  },
  options?: { supabase?: SupabaseClient }
): Promise<{ booking: BookingRecord } | { error: string; status: number }> {
  const supabase = options?.supabase ?? getDbClientOrThrowLocal();
  if (supabase) {
    return createBookingWithSupabase(supabase, customerId, input);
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

export async function dbUpdateBooking(
  bookingId: string,
  actor: { userId: string; role: UserRole },
  body: {
    status?: BookingStatus;
    totalDealAmount?: number;
    advanceAmount?: number;
  },
  options?: { supabase?: SupabaseClient }
): Promise<{ booking: BookingRecord } | { error: string; status: number }> {
  const supabase = options?.supabase ?? getDbClientOrThrowLocal();
  if (supabase) {
    return updateBookingWithSupabase(supabase, bookingId, actor, body);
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
  razorpayPaymentId: string,
  options?: { supabase?: SupabaseClient }
): Promise<{ booking: BookingRecord } | { error: string; status: number }> {
  const supabase = options?.supabase ?? getDbClientOrThrowLocal();
  if (supabase) {
    return confirmOnlinePaymentWithSupabase(
      supabase,
      bookingId,
      razorpayOrderId,
      razorpayPaymentId
    );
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
    const { data } = await supabase
      .from("saved_providers")
      .select("provider_id")
      .eq("customer_id", customerId);
    const ids = (data || []).map((r) => String(r.provider_id));
    if (ids.length === 0) return { savedProviderIds: [], savedProviders: [] };
    const { data: provRows } = await supabase
      .from("providers")
      .select("*")
      .in("id", ids)
      .eq("approval_status", "approved");
    const maps = await fetchScopedMaps(supabase, {
      providerRows: (provRows || []) as DbRow[],
    });
    return { savedProviderIds: ids, savedProviders: maps.providers };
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
    let query = supabase
      .from("reviews")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (opts.providerId) query = query.eq("provider_id", opts.providerId);
    if (opts.customerId) query = query.eq("customer_id", opts.customerId);
    if (!opts.includeHidden && !opts.customerId) {
      query = query.eq("is_visible", true);
    }
    const { data } = await query;
    const rows = (data || []) as DbRow[];
    const maps = await fetchScopedMaps(supabase, {
      providerIds: rows.map((r) => String(r.provider_id)),
      userIds: rows.map((r) => String(r.customer_id)),
    });
    return rows.map((r) =>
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
    const { data: bkgRow } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", input.bookingId)
      .maybeSingle();
    if (!bkgRow) return { error: "Booking not found.", status: 404 };
    const maps = await fetchScopedMaps(supabase, scopeForBookingRows([bkgRow as DbRow]));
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

/** Admin-only: the dashboard really does need every user and provider (capped). */
async function fetchAllMapsForAdmin(supabase: SupabaseClient) {
  const [usersRes, catsRes, provsRes] = await Promise.all([
    supabase.from("users").select(USER_CONTACT_COLUMNS).limit(5000),
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
    supabase.from("providers").select("*").limit(5000),
  ]);
  const users = ((usersRes.data || []) as unknown as DbRow[]).map((r) => mapUserRow(r));
  const categories = ((catsRes.data || []) as DbRow[]).map((r) => mapCategoryRow(r));
  const usersById = new Map(users.map((u) => [u.id, u]));
  const categoriesBySlug = new Map(categories.map((c) => [c.slug, c]));
  const providers = ((provsRes.data || []) as DbRow[]).map((r) =>
    mapProviderRow(r, usersById, categoriesBySlug)
  );
  const providersById = new Map(providers.map((p) => [p.id, p]));
  return { users, categories, providers, usersById, categoriesBySlug, providersById };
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
    const maps = await fetchAllMapsForAdmin(supabase);
    users = maps.users;
    categories = maps.categories;
    providers = maps.providers;

    const [bkgRes, comRes, revRes, tktRes] = await Promise.all([
      supabase.from("bookings").select("*").order("created_at", { ascending: false }).limit(1000),
      supabase.from("commissions").select("*").order("recorded_at", { ascending: false }).limit(1000),
      supabase.from("reviews").select("*").order("created_at", { ascending: false }).limit(1000),
      supabase.from("support_tickets").select("*").order("created_at", { ascending: false }).limit(500),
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
  let counts = { categories: 0, providers: 0, approvedProviders: 0 };

  const supabase = getDbClientOrThrowLocal();
  if (supabase) {
    const [cats, provs, approved] = await Promise.all([
      supabase.from("categories").select("*", { count: "exact", head: true }),
      supabase.from("providers").select("*", { count: "exact", head: true }),
      supabase
        .from("providers")
        .select("*", { count: "exact", head: true })
        .eq("approval_status", "approved"),
    ]);
    counts = {
      categories: cats.count ?? 0,
      providers: provs.count ?? 0,
      approvedProviders: approved.count ?? 0,
    };
  } else {
    const db = readDatabase();
    counts = {
      categories: db.categories.length,
      providers: db.providers.length,
      approvedProviders: db.providers.filter((p) => p.approvalStatus === "approved").length,
    };
  }

  return {
    status: "ok",
    backendEngine: supabaseActive ? "supabase_postgresql" : "local_json_store",
    storageEngine: supabaseActive ? "supabase_storage_ready" : "local_public_uploads",
    counts,
    timestamp: new Date().toISOString(),
  };
}
