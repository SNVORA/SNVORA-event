import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/db/supabase-client";
import { UserRole } from "@/types";

function createEphemeralAuthClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function signInWithSupabaseAuth(
  email: string,
  password: string
): Promise<{ ok: true; authUserId: string; emailConfirmed: boolean } | { ok: false }> {
  const client = createEphemeralAuthClient();
  if (!client) return { ok: false };

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.user) {
      return { ok: false };
    }
    return {
      ok: true,
      authUserId: data.user.id,
      emailConfirmed: Boolean(data.user.email_confirmed_at),
    };
  } catch {
    return { ok: false };
  }
}

export async function provisionSupabaseAuthUser(input: {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
  emailConfirmed: boolean;
}): Promise<{ authUserId: string } | { error: string }> {
  const admin = getSupabaseAdmin();
  if (!admin) return { error: "Supabase admin client unavailable." };

  const normalized = input.email.trim().toLowerCase();
  const { data, error } = await admin.auth.admin.createUser({
    email: normalized,
    password: input.password,
    email_confirm: input.emailConfirmed,
    user_metadata: {
      full_name: input.fullName,
      role: input.role,
    },
  });

  if (!error && data.user) {
    return { authUserId: data.user.id };
  }

  // If the email already existed in auth.users (e.g. from partial retry), locate and update it
  const { data: listData } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  const matched = listData?.users?.find(
    (u) => u.email?.toLowerCase() === normalized
  );
  if (matched) {
    await admin.auth.admin.updateUserById(matched.id, {
      password: input.password,
      email_confirm: input.emailConfirmed,
      user_metadata: { full_name: input.fullName, role: input.role },
    });
    return { authUserId: matched.id };
  }

  return { error: error?.message || "Unable to provision Supabase Auth user." };
}

export async function updateSupabaseAuthPasswordAndRevokeSessions(
  authUserId: string,
  newPassword: string,
  confirmEmail = true
): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return false;

  const { error } = await admin.auth.admin.updateUserById(authUserId, {
    password: newPassword,
    ...(confirmEmail ? { email_confirm: true } : {}),
  });
  if (error) return false;

  await admin.auth.admin.signOut(authUserId, "global").catch(() => {});
  return true;
}

export async function updateSupabaseAuthEmail(
  authUserId: string,
  email: string
): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return false;
  const { error } = await admin.auth.admin.updateUserById(authUserId, {
    email: email.trim().toLowerCase(),
    email_confirm: true,
  });
  return !error;
}

export async function confirmSupabaseAuthEmail(authUserId: string): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return false;
  const { error } = await admin.auth.admin.updateUserById(authUserId, {
    email_confirm: true,
  });
  return !error;
}
