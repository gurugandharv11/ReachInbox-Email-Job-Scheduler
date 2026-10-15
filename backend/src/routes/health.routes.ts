import { Router, Request, Response } from 'express';
import { redisClient } from '../config/redis';
import { isElasticsearchAvailable, checkElasticsearchHealth } from '../config/elasticsearch';
import { getQueueMetrics } from '../queues/email.queue';
import prisma from '../db/prisma';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  let redisStatus = 'offline';
  try {
    const pong = await redisClient.ping();
    if (pong === 'PONG') redisStatus = 'healthy';
  } catch (err: any) {
    redisStatus = `error: ${err.message}`;
  }

  let dbStatus = 'offline';
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = 'healthy';
  } catch (err: any) {
    dbStatus = `error: ${err.message}`;
  }

  const esHealthy = await checkElasticsearchHealth();

  let queueMetrics = { waiting: 0, active: 0, delayed: 0, completed: 0, failed: 0 };
  try {
    queueMetrics = await getQueueMetrics();
  } catch (err) {
    // Queue may be waiting for Redis
  }

  const isHealthy = redisStatus === 'healthy' && dbStatus === 'healthy';

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    services: {
      redis: redisStatus,
      database: dbStatus,
      elasticsearch: esHealthy ? 'healthy' : 'offline (db fallback active)',
    },
    queue: queueMetrics,
  });
});

export default router;
