import Redis from 'ioredis';
import { env } from './env';

export const redisConnectionOptions = {
  host: env.redisHost,
  port: env.redisPort,
  password: env.redisPassword,
  maxRetriesPerRequest: null, // Required by BullMQ
  enableReadyCheck: false,
  retryStrategy(times: number) {
    const delay = Math.min(times * 200, 2000);
    return delay;
  },
};

// Standalone Redis client for rate limiting and custom operations
export const redisClient = new Redis(redisConnectionOptions);

redisClient.on('connect', () => {
  console.log(`[Redis] Connected to Redis at ${env.redisHost}:${env.redisPort}`);
});

redisClient.on('error', (err) => {
  console.error('[Redis] Connection Error:', err.message);
});
