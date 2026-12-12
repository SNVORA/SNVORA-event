-- ==============================================================================
-- SNVORA Marketplace — Production PostgreSQL / Supabase Schema
-- Tagline: "Every Celebration, One Destination."
-- Commission Rule: 2% on TOTAL agreed deal amount for every successful deal.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS / PROFILES (Role-based: customer | provider | admin)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'provider', 'admin')) DEFAULT 'customer',
  city TEXT,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. SERVICE CATEGORIES
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  icon_name TEXT NOT NULL DEFAULT 'Sparkles',
  is_popular BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. SERVICE PROVIDERS
CREATE TABLE IF NOT EXISTS public.providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  category_slug TEXT NOT NULL REFERENCES public.categories(slug) ON UPDATE CASCADE,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  description TEXT NOT NULL,
  years_experience INTEGER NOT NULL DEFAULT 1,
  starting_price INTEGER NOT NULL CHECK (starting_price >= 0),
  profile_image TEXT NOT NULL,
  cover_image TEXT,
  portfolio_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  available_services JSONB NOT NULL DEFAULT '[]'::jsonb, -- Array of { id, title, description, price, unit }
  rating_avg NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
  review_count INTEGER NOT NULL DEFAULT 0,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  approval_status TEXT NOT NULL CHECK (approval_status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_providers_category ON public.providers(category_slug);
CREATE INDEX IF NOT EXISTS idx_providers_city ON public.providers(city);
CREATE INDEX IF NOT EXISTS idx_providers_approval ON public.providers(approval_status);

-- 4. BOOKINGS & ENQUIRIES
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code TEXT UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  service_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_date DATE NOT NULL,
  event_city TEXT NOT NULL,
  event_venue TEXT,
  guest_count INTEGER,
  notes TEXT,
  request_type TEXT NOT NULL CHECK (request_type IN ('enquiry', 'booking')) DEFAULT 'booking',
  status TEXT NOT NULL CHECK (
    status IN ('enquiry', 'pending', 'accepted', 'confirmed', 'completed', 'rejected', 'cancelled')
  ) DEFAULT 'pending',
  -- Total agreed deal amount (2% commission is ALWAYS computed on total_deal_amount, never advance)
  total_deal_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  advance_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  commission_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.0200,
  commission_amount NUMERIC(12, 2) GENERATED ALWAYS AS (ROUND(total_deal_amount * commission_rate, 2)) STORED,
  provider_net_amount NUMERIC(12, 2) GENERATED ALWAYS AS (ROUND(total_deal_amount - (total_deal_amount * commission_rate), 2)) STORED,
  payment_gateway_status TEXT NOT NULL CHECK (
    payment_gateway_status IN ('not_initiated', 'order_created', 'ready_for_razorpay', 'paid_offline', 'paid_online')
  ) DEFAULT 'ready_for_razorpay',
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_customer ON public.bookings(customer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_provider ON public.bookings(provider_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status);

-- 5. COMMISSION LEDGER (Created/synced when a deal is accepted/confirmed/completed)
CREATE TABLE IF NOT EXISTS public.commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID UNIQUE NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  total_deal_amount NUMERIC(12, 2) NOT NULL CHECK (total_deal_amount >= 0),
  commission_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.0200,
  commission_amount NUMERIC(12, 2) NOT NULL,
  provider_net_amount NUMERIC(12, 2) NOT NULL,
  deal_status TEXT NOT NULL CHECK (deal_status IN ('active', 'completed', 'cancelled')) DEFAULT 'active',
  settlement_status TEXT NOT NULL CHECK (settlement_status IN ('pending', 'invoiced', 'settled')) DEFAULT 'pending',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

-- 6. SAVED PROVIDERS (Customer Favourites)
CREATE TABLE IF NOT EXISTS public.saved_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(customer_id, provider_id)
);

-- 7. REVIEWS
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID UNIQUE NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. CONTACT & SUPPORT TICKETS
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('general', 'booking_support', 'complaint', 'provider_onboarding')) DEFAULT 'general',
  message TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'in_progress', 'resolved')) DEFAULT 'open',
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) & STORAGE POLICIES
-- ==============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

-- Public read access to categories and approved providers & visible reviews
DROP POLICY IF EXISTS "Public read categories" ON public.categories;
CREATE POLICY "Public read categories" ON public.categories FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Public read approved providers" ON public.providers;
CREATE POLICY "Public read approved providers" ON public.providers FOR SELECT USING (approval_status = 'approved');
DROP POLICY IF EXISTS "Public read visible reviews" ON public.reviews;
CREATE POLICY "Public read visible reviews" ON public.reviews FOR SELECT USING (is_visible = TRUE);

-- Lock down sensitive tables and grant explicit permissions
REVOKE ALL ON public.users, public.bookings, public.commissions, public.saved_providers, public.support_tickets FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT ON public.categories, public.providers, public.reviews TO anon, authenticated;

-- Storage bucket setup (5 MB limit, JPG/PNG/WebP only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'provider-portfolios',
  'provider-portfolios',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
