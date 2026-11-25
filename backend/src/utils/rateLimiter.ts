import { redisClient } from '../config/redis.js';

/* Rate-limit key: keyed by sender + current hour window */

function getRateLimitKey(senderEmail: string): string {
  const now = new Date();
  const hourWindow = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}${String(now.getUTCHours()).padStart(2, '0')}`;
  return `ratelimit:${senderEmail}:${hourWindow}`;
}

/* Atomically increments the per-sender hourly counter. */
export async function checkAndIncrementRateLimit(
  senderEmail: string,
  hourlyLimit: number
): Promise<{ allowed: boolean; count: number; limit: number }> {
  const key = getRateLimitKey(senderEmail);

  // INCR is atomic — safe across multiple workers/instances
  const count = await redisClient.incr(key);

  // Set TTL on first increment so key auto-expires after the hour window
  if (count === 1) {
    await redisClient.expire(key, 3600);
  }

  return {
    allowed: count <= hourlyLimit,
    count,
    limit: hourlyLimit,
  };
}

/**
 * Peeks at the current rate-limit counter without incrementing.
 */
export async function getRateLimitCount(senderEmail: string): Promise<number> {
  const key = getRateLimitKey(senderEmail);
  const val = await redisClient.get(key);
  return val ? parseInt(val, 10) : 0;
}

/**
 * Calculates milliseconds until the start of the next UTC hour.
 */
export function msUntilNextHour(): number {
  const now = new Date();
  const nextHour = new Date(now);
  nextHour.setUTCHours(now.getUTCHours() + 1, 0, 0, 0);
  return nextHour.getTime() - now.getTime();
}
