/**
 * Fixed-window, in-memory rate limiter for Route Handlers.
 *
 * Limitation: state lives in one server instance. On Vercel each serverless instance
 * has its own counters, so this slows abuse but is not a global guarantee. For a hard
 * limit, back the same interface with a shared store (for example Redis / Upstash).
 */
export const RATE_LIMIT_MAX = 100; // requests
export const RATE_LIMIT_WINDOW_MS = 60_000; // per minute, per client + route

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

export type RateLimitResult = { ok: true } | { ok: false; retryAfter: number };

export function checkRateLimit(
  key: string,
  max = RATE_LIMIT_MAX,
  windowMs = RATE_LIMIT_WINDOW_MS,
  now = Date.now(),
): RateLimitResult {
  if (buckets.size > MAX_BUCKETS) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    if (buckets.size > MAX_BUCKETS) buckets.clear(); // bound memory under a key-flood
  }
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }
  bucket.count += 1;
  if (bucket.count > max) return { ok: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  return { ok: true };
}

/** Best-effort client address behind a proxy (Vercel sets x-forwarded-for). */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

/** Test helper. */
export function resetRateLimits() {
  buckets.clear();
}
