#!/usr/bin/env node
// Creates the first real admin account in Supabase Auth + public.users.
//
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
//   node scripts/create-admin.mjs you@example.com "Your Name" +919812345678
//
// The password is read from SNVORA_ADMIN_PASSWORD, or typed at a hidden prompt.
import crypto from "node:crypto";
import readline from "node:readline";
import { createClient } from "@supabase/supabase-js";

const [email, fullName, phone] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!email || !fullName || !phone || !url || !key) {
  console.error(
    "Usage: NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-admin.mjs <email> <full name> <phone>"
  );
  process.exit(1);
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl._writeToOutput = (s) => {
      if (s.includes(question)) rl.output.write(s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

const password =
  process.env.SNVORA_ADMIN_PASSWORD || (await promptHidden("Admin password (min 10 chars): "));
if (!password || password.length < 10 || password.length > 128) {
  console.error("Password must be between 10 and 128 characters.");
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString("hex");
const hash = `${salt}:${crypto.scryptSync(password, salt, 64).toString("hex")}`;

const supabase = createClient(url, key, { auth: { persistSession: false } });
const normalizedEmail = email.trim().toLowerCase();

const { data: existing } = await supabase
  .from("users")
  .select("id")
  .eq("email", normalizedEmail)
  .maybeSingle();
if (existing) {
  console.error(`A user with ${normalizedEmail} already exists.`);
  process.exit(1);
}

const { data: authCreated, error: authErr } = await supabase.auth.admin.createUser({
  email: normalizedEmail,
  password,
  email_confirm: true,
  user_metadata: { full_name: fullName.trim(), role: "admin" },
});

if (authErr || !authCreated?.user) {
  console.error("Could not create Supabase Auth admin:", authErr?.message || "Unknown error");
  process.exit(1);
}

const now = new Date().toISOString();
const { error } = await supabase.from("users").insert({
  id: crypto.randomUUID(),
  auth_user_id: authCreated.user.id,
  full_name: fullName.trim(),
  email: normalizedEmail,
  phone: phone.trim(),
  password_hash: hash,
  role: "admin",
  city: "Kolkata",
  is_active: true,
  email_verified_at: now,
  token_version: 1,
});
if (error) {
  await supabase.auth.admin.deleteUser(authCreated.user.id).catch(() => {});
  console.error("Could not create admin profile:", error.message);
  process.exit(1);
}
console.log(`Admin ${normalizedEmail} created in Supabase Auth and public.users. Sign in at /login.`);
