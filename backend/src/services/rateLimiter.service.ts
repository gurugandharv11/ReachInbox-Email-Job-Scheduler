import { redisClient } from '../config/redis';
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
  // Add a small jitter (1 to 5 seconds) to prevent thundering herd
  return Math.max(diff, 1000) + Math.floor(Math.random() * 3000);
}

export async function checkAndIncrementRateLimit(
  senderEmail: string,
  configuredLimit?: number,
  userId?: string
): Promise<RateLimitCheckResult> {
  const limit = configuredLimit && configuredLimit > 0 ? configuredLimit : env.maxEmailsPerHour;
  const hourWindow = getCurrentHourWindow();
  const redisKey = `ratelimit:${senderEmail}:${hourWindow}`;
  const alertSentKey = `ratelimit:alert:${senderEmail}:${hourWindow}`;

  try {
    // Atomic increment in Redis
    const currentCount = await redisClient.incr(redisKey);

    // Set TTL on first count (keep key for 2 hours for safe cleanup)
    if (currentCount === 1) {
      await redisClient.expire(redisKey, 7200);
    }

    if (currentCount > limit) {
      const rescheduleDelayMs = getMsUntilNextHourWindow();
      const nextWindowTimestamp = Date.now() + rescheduleDelayMs;

      // Check if we already alerted Slack for this hour window
      const alreadyAlerted = await redisClient.get(alertSentKey);
      if (!alreadyAlerted) {
        await redisClient.set(alertSentKey, 'true', 'EX', 3600);
        // Send live Slack alert
        sendSlackRateLimitAlert(
          {
            senderEmail,
            hourWindow,
            hourlyLimit: limit,
            currentCount,
            nextWindowTimestamp,
          },
          userId
        ).catch((err) => console.error('[RateLimiter] Slack alert error:', err));
      }

      // Log in DB for audit trail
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
      } catch (dbErr) {
        // Non-critical audit log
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
  } catch (redisError: any) {
    console.warn(`[RateLimiter] Redis unavailable, using DB fallback for rate limit: ${redisError.message}`);

    // Fallback using Prisma DB
    const startOfHour = new Date();
    startOfHour.setMinutes(0, 0, 0);

    const sentThisHour = await prisma.email.count({
      where: {
        senderEmail,
        status: 'SENT',
        sentAt: { gte: startOfHour },
      },
    });

    if (sentThisHour >= limit) {
      const rescheduleDelayMs = getMsUntilNextHourWindow();
      return {
        allowed: false,
        currentCount: sentThisHour + 1,
        hourlyLimit: limit,
        rescheduleDelayMs,
      };
    }

    return {
      allowed: true,
      currentCount: sentThisHour + 1,
      hourlyLimit: limit,
    };
  }
}
