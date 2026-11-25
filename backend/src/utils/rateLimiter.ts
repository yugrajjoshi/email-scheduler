import { redisClient } from '../config/redis.js';

function getRateLimitKey(senderEmail: string): string {
  const now = new Date();
  const hourWindow = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}${String(now.getUTCHours()).padStart(2, '0')}`;
  return `ratelimit:${senderEmail}:${hourWindow}`;
}

export async function checkAndIncrementRateLimit(
  senderEmail: string,
  hourlyLimit: number
): Promise<{ allowed: boolean; count: number; limit: number }> {
  const key = getRateLimitKey(senderEmail);
  const count = await redisClient.incr(key);

  if (count === 1) {
    await redisClient.expire(key, 3600);
  }

  if (count > hourlyLimit) {
    // Decrement so unsent rescheduled emails do not artificially inflate the hourly count
    await redisClient.decr(key);
    return {
      allowed: false,
      count: count - 1,
      limit: hourlyLimit,
    };
  }

  return {
    allowed: true,
    count,
    limit: hourlyLimit,
  };
}

export async function getRateLimitCount(senderEmail: string): Promise<number> {
  const key = getRateLimitKey(senderEmail);
  const val = await redisClient.get(key);
  return val ? parseInt(val, 10) : 0;
}

export function msUntilNextHour(): number {
  const now = new Date();
  const nextHour = new Date(now);
  nextHour.setUTCHours(now.getUTCHours() + 1, 0, 0, 0);
  return nextHour.getTime() - now.getTime();
}
