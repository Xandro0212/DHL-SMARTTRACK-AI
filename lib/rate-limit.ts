import "server-only";

/**
 * Rate limiter in-memory sederhana (sliding window) per key.
 * Berlaku per instance server; pada deployment serverless multi-instance,
 * gunakan penyimpanan bersama (mis. Redis/Upstash) untuk batas global.
 */
const buckets = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;

  const timestamps = (buckets.get(key) ?? []).filter((time) => time > windowStart);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    buckets.set(key, timestamps);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }

  timestamps.push(now);
  buckets.set(key, timestamps);

  // Bersihkan bucket lama agar memori tidak tumbuh tanpa batas.
  if (buckets.size > 2000) {
    for (const [bucketKey, times] of buckets) {
      if (times.length === 0 || times[times.length - 1] < windowStart) {
        buckets.delete(bucketKey);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - timestamps.length),
    retryAfterSeconds: 0,
  };
}
