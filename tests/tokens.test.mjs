import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeTokenExpiry,
  EMAIL_VERIFY_TTL_MS,
  generateRawAuthToken,
  hashAuthToken,
  isStoredTokenValid,
  PASSWORD_RESET_TTL_MS,
} from "../src/lib/tokens.ts";

test("generateRawAuthToken creates unique high-entropy tokens and deterministic sha256 hashes", () => {
  const a = generateRawAuthToken();
  const b = generateRawAuthToken();
  assert.notEqual(a, b);
  assert.ok(a.length >= 32);
  assert.equal(hashAuthToken(a), hashAuthToken(a));
  assert.notEqual(hashAuthToken(a), a);
  assert.equal(hashAuthToken(a).length, 64);
});

test("password reset tokens expire strictly after 30 minutes", () => {
  const now = 1_700_000_000_000;
  const expiresAt = computeTokenExpiry("password_reset", now);
  assert.equal(Date.parse(expiresAt) - now, PASSWORD_RESET_TTL_MS);
  assert.equal(PASSWORD_RESET_TTL_MS, 30 * 60 * 1000);

  const raw = generateRawAuthToken();
  const record = {
    tokenHash: hashAuthToken(raw),
    purpose: "password_reset",
    expiresAt,
    usedAt: null,
  };

  assert.equal(isStoredTokenValid(record, raw, "password_reset", now + 1000).valid, true);
  const expired = isStoredTokenValid(
    record,
    raw,
    "password_reset",
    now + PASSWORD_RESET_TTL_MS
  );
  assert.equal(expired.valid, false);
  if (!expired.valid) assert.equal(expired.reason, "expired");
});

test("single-use tokens reject reuse, wrong purpose, and wrong raw token", () => {
  const now = 1_700_000_000_000;
  const raw = generateRawAuthToken();
  const record = {
    tokenHash: hashAuthToken(raw),
    purpose: "email_verify",
    expiresAt: computeTokenExpiry("email_verify", now),
    usedAt: null,
  };

  assert.equal(Date.parse(record.expiresAt) - now, EMAIL_VERIFY_TTL_MS);

  const wrongPurpose = isStoredTokenValid(record, raw, "password_reset", now + 1000);
  assert.equal(wrongPurpose.valid, false);
  if (!wrongPurpose.valid) assert.equal(wrongPurpose.reason, "mismatch");

  const wrongToken = isStoredTokenValid(record, "wrong-token-value-123456", "email_verify", now + 1000);
  assert.equal(wrongToken.valid, false);
  if (!wrongToken.valid) assert.equal(wrongToken.reason, "mismatch");

  record.usedAt = new Date(now + 2000).toISOString();
  const reused = isStoredTokenValid(record, raw, "email_verify", now + 3000);
  assert.equal(reused.valid, false);
  if (!reused.valid) assert.equal(reused.reason, "used");
});
