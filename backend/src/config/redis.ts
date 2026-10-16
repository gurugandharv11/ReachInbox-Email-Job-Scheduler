import Redis from 'ioredis';
import { env } from './env';

export const redisConnectionOptions = {
  host: env.redisHost,
  port: env.redisPort,
  password: env.redisPassword,
  maxRetriesPerRequest: null, // Required by BullMQ
  enableReadyCheck: true,
  retryStrategy(times: number) {
    if (times > 10) {
      console.error(`[Redis] Fatal: Unable to connect to Redis at ${env.redisHost}:${env.redisPort} after ${times} attempts.`);
      return null; // Stop retrying after 10 attempts
    }
    const delay = Math.min(times * 300, 3000);
    return delay;
  },
};

// Standalone Redis client for rate limiting and Lua scripts
export const redisClient = new Redis(redisConnectionOptions);

export let isRedisConnected = false;

redisClient.on('connect', () => {
  isRedisConnected = true;
  console.log(`[Redis] Connected to Redis instance at ${env.redisHost}:${env.redisPort}`);
});

redisClient.on('error', (err) => {
  isRedisConnected = false;
  console.error(`[Redis] Connection Error at ${env.redisHost}:${env.redisPort}: ${err.message}`);
});

export async function checkRedisHealth(): Promise<boolean> {
  try {
    const res = await redisClient.ping();
    return res === 'PONG';
  } catch (err: any) {
    return false;
  }
}
