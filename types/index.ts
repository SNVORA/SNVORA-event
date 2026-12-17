export type UserRole = "customer" | "provider" | "admin";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type BookingStatus =
  | "enquiry"
  | "pending"
  | "accepted"
  | "confirmed"
  | "completed"
  | "rejected"
  | "cancelled";

export type SettlementStatus = "pending" | "invoiced" | "settled";

export type PaymentGatewayStatus =
  | "not_initiated"
  | "order_created"
  | "ready_for_razorpay"
  | "paid_offline"
  | "paid_online";

export interface UserRecord {
  id: string;
  authUserId?: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  city: string;
  avatarUrl?: string;
  isActive: boolean;
  emailVerified: boolean;
  tokenVersion: number;
  createdAt: string;
}

export interface SafeUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  city: string;
  avatarUrl?: string;
  isActive: boolean;
  emailVerified: boolean;
  createdAt: string;
}

export interface AuthTokenEntry {
  id: string;
  userId: string;
  purpose: "password_reset" | "email_verify";
  tokenHash: string;
  expiresAt: string;
  usedAt?: string | null;
  createdAt: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  iconName: string;
  isPopular: boolean;
  sortOrder: number;
}

export interface ProviderServicePackage {
  id: string;
  title: string;
  description: string;
  price: number;
  unit: string;
}

export interface ProviderRecord {
  id: string;
  userId: string;
  businessName: string;
  ownerName: string;
  categorySlug: string;
  categoryName: string;
  city: string;
  address: string;
  description: string;
  yearsExperience: number;
  startingPrice: number;
  profileImage: string;
  coverImage: string;
  portfolioImages: string[];
  availableServices: ProviderServicePackage[];
  ratingAvg: number;
  reviewCount: number;
  isAvailable: boolean;
  isFeatured: boolean;
  approvalStatus: ApprovalStatus;
  createdAt: string;
}

export interface BookingRecord {
  id: string;
  bookingCode: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  providerId: string;
  providerBusinessName: string;
  categoryName: string;
  serviceName: string;
  eventType: string;
  eventDate: string;
  eventCity: string;
  eventVenue?: string;
  guestCount?: number;
  notes?: string;
  requestType: "enquiry" | "booking";
  status: BookingStatus;
  totalDealAmount: number;
  advanceAmount: number;
  commissionRate: number; // 0.02 (2%)
  commissionAmount: number;
  providerNetAmount: number;
  paymentGatewayStatus: PaymentGatewayStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommissionRecord {
  id: string;
  bookingId: string;
  bookingCode: string;
  providerId: string;
  providerBusinessName: string;
  customerId: string;
  customerName: string;
  totalDealAmount: number;
  commissionRate: number;
  commissionAmount: number;
  providerNetAmount: number;
  dealStatus: "active" | "completed" | "cancelled";
  settlementStatus: SettlementStatus;
  recordedAt: string;
  settledAt?: string;
}

export interface ReviewRecord {
  id: string;
  bookingId: string;
  customerId: string;
  customerName: string;
  providerId: string;
  providerBusinessName: string;
  rating: number;
  comment: string;
  isVisible: boolean;
  createdAt: string;
}

export interface SavedProviderRecord {
  id: string;
  customerId: string;
  providerId: string;
  createdAt: string;
}

export interface SupportTicketRecord {
  id: string;
  userId?: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  category: "general" | "booking_support" | "complaint" | "provider_onboarding";
  message: string;
  status: "open" | "in_progress" | "resolved";
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DatabaseSchema {
  users: UserRecord[];
  categories: CategoryRecord[];
  providers: ProviderRecord[];
  bookings: BookingRecord[];
  commissions: CommissionRecord[];
  reviews: ReviewRecord[];
  savedProviders: SavedProviderRecord[];
  supportTickets: SupportTicketRecord[];
  authTokens?: AuthTokenEntry[];
}
