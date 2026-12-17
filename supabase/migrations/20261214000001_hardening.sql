-- ==============================================================================
-- SNVORA hardening migration
--  * missing indexes (reviews, commissions, event_date, text search)
--  * database-level guard against double-booking a provider on the same date
--  * repair commission ledger rows that drifted from bookings (paise vs rupees)
--  * stop exposing provider/review columns to the public anon key
-- Safe to run on an existing database.
-- ==============================================================================

-- 1. Indexes ----------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_reviews_provider ON public.reviews(provider_id);
CREATE INDEX IF NOT EXISTS idx_reviews_customer ON public.reviews(customer_id);
CREATE INDEX IF NOT EXISTS idx_commissions_provider ON public.commissions(provider_id);
CREATE INDEX IF NOT EXISTS idx_bookings_event_date ON public.bookings(event_date);
CREATE INDEX IF NOT EXISTS idx_saved_providers_provider ON public.saved_providers(provider_id);
CREATE INDEX IF NOT EXISTS idx_providers_user ON public.providers(user_id);
CREATE INDEX IF NOT EXISTS idx_providers_listing
  ON public.providers(approval_status, is_featured DESC, rating_avg DESC);

-- Trigram indexes so ILIKE '%term%' provider search does not scan the table.
CREATE INDEX IF NOT EXISTS idx_providers_name_trgm
  ON public.providers USING gin (business_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_providers_description_trgm
  ON public.providers USING gin (description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_providers_city_trgm
  ON public.providers USING gin (city gin_trgm_ops);

-- 2. No double-booking ------------------------------------------------------
-- A provider can hold at most one accepted/confirmed booking per date.
-- If this fails, two active bookings already share a provider and date: resolve
-- them (cancel one) and run the migration again.
DO $$
DECLARE
  dupes INTEGER;
BEGIN
  SELECT COUNT(*) INTO dupes FROM (
    SELECT provider_id, event_date
    FROM public.bookings
    WHERE status IN ('accepted', 'confirmed')
    GROUP BY provider_id, event_date
    HAVING COUNT(*) > 1
  ) d;
  IF dupes > 0 THEN
    RAISE EXCEPTION
      'Found % provider/date pairs with more than one accepted or confirmed booking. Cancel the extras, then re-run.',
      dupes;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_bookings_provider_date_active
  ON public.bookings(provider_id, event_date)
  WHERE status IN ('accepted', 'confirmed');

-- 3. Commission source of truth ---------------------------------------------
-- bookings.commission_amount (generated column, paise precision) is the source of
-- truth. The application now copies it into the commissions ledger instead of
-- rounding to whole rupees, so repair rows written by the old code. Settled rows
-- are left untouched because they may already have been invoiced.
UPDATE public.commissions c
SET commission_amount = b.commission_amount,
    provider_net_amount = b.provider_net_amount,
    total_deal_amount = b.total_deal_amount
FROM public.bookings b
WHERE b.id = c.booking_id
  AND c.settlement_status <> 'settled'
  AND (
    c.commission_amount IS DISTINCT FROM b.commission_amount
    OR c.provider_net_amount IS DISTINCT FROM b.provider_net_amount
  );

-- 4. Public data exposure ---------------------------------------------------
-- The anon key ships to every browser. The app reads providers and reviews through
-- the server (service role), so anonymous direct access is not needed and would
-- expose provider addresses and review customer ids. Categories stay public.
DROP POLICY IF EXISTS "Public read approved providers" ON public.providers;
DROP POLICY IF EXISTS "Public read visible reviews" ON public.reviews;
REVOKE ALL ON public.providers, public.reviews FROM anon, authenticated;

-- If you later want direct public reads, expose a view with only safe columns:
--   CREATE VIEW public.public_providers AS
--     SELECT id, business_name, category_slug, city, description, years_experience,
--            starting_price, profile_image, cover_image, portfolio_images,
--            available_services, rating_avg, review_count, is_available, is_featured
--     FROM public.providers WHERE approval_status = 'approved';
--   GRANT SELECT ON public.public_providers TO anon, authenticated;
