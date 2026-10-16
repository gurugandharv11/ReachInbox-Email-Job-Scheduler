import { redisClient, checkRedisHealth } from '../config/redis';
import { env } from '../config/env';
import prisma from '../db/prisma';
import { sendSlackRateLimitAlert } from './slack.service';

export interface RateLimitCheckResult {
  allowed: boolean;
  currentCount: number;
  hourlyLimit: number;
  rescheduleDelayMs?: number;
}

export function getCurrentHourWindow(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const h = String(date.getUTCHours()).padStart(2, '0');
  return `${y}-${m}-${d}-${h}`;
}

export function getMsUntilNextHourWindow(date = new Date()): number {
  const nextHour = new Date(date);
  nextHour.setUTCHours(nextHour.getUTCHours() + 1, 0, 0, 0);
  const diff = nextHour.getTime() - date.getTime();
  // Add a small jitter (100ms - 2000ms) to prevent thundering herd when the next hour opens
  return Math.max(diff, 1000) + Math.floor(Math.random() * 2000);
}

// Atomic Lua script executed inside Redis engine
const ATOMIC_RATE_LIMIT_LUA = `
  local current = redis.call('INCR', KEYS[1])
  if current == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[1])
  end
  return current
`;

export async function checkAndIncrementRateLimit(
  senderEmail: string,
  configuredLimit?: number,
  userId?: string
): Promise<RateLimitCheckResult> {
  const isHealthy = await checkRedisHealth();
  if (!isHealthy) {
    throw new Error(`Redis service is unavailable. Rate limiting requires an active Redis cluster.`);
  }

  const limit = configuredLimit && configuredLimit > 0 ? configuredLimit : env.maxEmailsPerHour;
  const hourWindow = getCurrentHourWindow();
  const redisKey = `ratelimit:${senderEmail}:${hourWindow}`;
  const alertSentKey = `ratelimit:alert:${senderEmail}:${hourWindow}`;

  // Execute atomic Lua script (TTL 7200 seconds = 2 hours)
  const currentCount = (await redisClient.eval(ATOMIC_RATE_LIMIT_LUA, 1, redisKey, 7200)) as number;

  if (currentCount > limit) {
    const rescheduleDelayMs = getMsUntilNextHourWindow();
    const nextWindowTimestamp = Date.now() + rescheduleDelayMs;

    // Check if Slack alert was already dispatched for this hour window
    const alreadyAlerted = await redisClient.get(alertSentKey);
    if (!alreadyAlerted) {
      await redisClient.set(alertSentKey, 'true', 'EX', 3600);
      // Trigger live Slack alert
      sendSlackRateLimitAlert(
        {
          senderEmail,
          hourWindow,
          hourlyLimit: limit,
          currentCount,
          nextWindowTimestamp,
        },
        userId
      ).catch((err) => console.error('[RateLimiter] Slack alert delivery error:', err.message));
    }

    // Persist rate limit audit record in PostgreSQL
    try {
      await prisma.rateLimitLog.create({
        data: {
          senderEmail,
          hourWindow,
          count: currentCount,
          limit,
          notifiedSlack: !alreadyAlerted,
        },
      });
    } catch (err: any) {
      console.warn(`[RateLimiter] Audit log warning: ${err.message}`);
    }

    return {
      allowed: false,
      currentCount,
      hourlyLimit: limit,
      rescheduleDelayMs,
    };
  }

  return {
    allowed: true,
    currentCount,
    hourlyLimit: limit,
  };
}
