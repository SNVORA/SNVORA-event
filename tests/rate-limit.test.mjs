import { test } from "node:test";
import assert from "node:assert/strict";
import { checkRateLimit, verifySameOrigin } from "../src/lib/rate-limit.ts";

delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;

test("rate limiter blocks after the limit within the window", async () => {
  const key = `test:${Math.random()}`;
  assert.equal((await checkRateLimit(key, 2, 60_000)).allowed, true);
  assert.equal((await checkRateLimit(key, 2, 60_000)).allowed, true);
  const blocked = await checkRateLimit(key, 2, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
});

test("rate limiter buckets are independent per key", async () => {
  const a = `test:a:${Math.random()}`;
  const b = `test:b:${Math.random()}`;
  await checkRateLimit(a, 1, 60_000);
  assert.equal((await checkRateLimit(a, 1, 60_000)).allowed, false);
  assert.equal((await checkRateLimit(b, 1, 60_000)).allowed, true);
});

const req = (headers) => new Request("https://snvora.test/api/x", { method: "POST", headers });

test("same-origin check accepts matching Origin and rejects others", () => {
  assert.equal(verifySameOrigin(req({ host: "snvora.test", origin: "https://snvora.test" })), true);
  assert.equal(verifySameOrigin(req({ host: "snvora.test", origin: "https://evil.example" })), false);
});

test("same-origin check no longer trusts requests with no origin signal", () => {
  assert.equal(verifySameOrigin(req({ host: "snvora.test" })), false);
  assert.equal(verifySameOrigin(req({ host: "snvora.test", "sec-fetch-site": "same-origin" })), true);
  assert.equal(verifySameOrigin(req({ host: "snvora.test", "sec-fetch-site": "cross-site" })), false);
});
