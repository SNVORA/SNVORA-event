-- ==============================================================================
-- Migration: Supabase Auth linkage, session token_version, email verification,
--            and single-use hashed tokens for password reset & verification.
-- Safe to run on an existing production database.
-- ==============================================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE,
  ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;

-- Preserve access for already-registered pre-migration accounts so existing
-- customers, providers, and admins are not locked out on deploy.
UPDATE public.users
SET email_verified_at = COALESCE(email_verified_at, created_at)
WHERE auth_user_id IS NULL
  AND email_verified_at IS NULL;

CREATE TABLE IF NOT EXISTS public.auth_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('password_reset', 'email_verify')),
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_purpose
  ON public.auth_tokens(user_id, purpose)
  WHERE used_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_auth_tokens_expires
  ON public.auth_tokens(expires_at);

ALTER TABLE public.auth_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.auth_tokens FROM anon, authenticated;
GRANT ALL ON public.auth_tokens TO service_role;
