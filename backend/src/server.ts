import { createApp } from './app';
import { env } from './config/env';
import { startEmailWorker } from './workers/email.worker';
import { reconcilePendingJobs } from './queues/email.queue';
import { initElasticsearch } from './services/elasticsearch.service';
import { getTransporter } from './services/smtp.service';

import { ensureRedisServer, stopRedisServer } from './config/redisServer';

async function bootstrap() {
  console.log('----------------------------------------------------');
  console.log('🚀 Starting ReachInbox Email Job Scheduler Service...');
  console.log('----------------------------------------------------');

  // Ensure Redis server is running (auto-start embedded if running locally without Docker)
  await ensureRedisServer();

  const app = createApp();

  // 1. Initialize Ethereal fake SMTP
  try {
    await getTransporter();
  } catch (err: any) {
    console.warn(`[SMTP] Warning during SMTP init: ${err.message}`);
  }

  // 2. Initialize Elasticsearch index
  initElasticsearch().catch((err) => {
    console.warn(`[Elasticsearch] Background initialization: ${err.message}`);
  });

  // 3. Start BullMQ Email Worker
  let worker: any = null;
  try {
    worker = startEmailWorker();
  } catch (err: any) {
    console.error(`[Worker] Failed to start email worker: ${err.message}`);
  }

  // 4. Reconcile any pending jobs from DB (Persistence across restarts)
  reconcilePendingJobs().catch((err) => {
    console.error(`[Reconciler] Startup reconciliation error: ${err.message}`);
  });

  // 5. Start HTTP server
  const server = app.listen(env.port, () => {
    console.log(`\n✅ Server is live on port ${env.port}`);
    console.log(`🌐 API Endpoint:       http://localhost:${env.port}/api`);
    console.log(`📊 BullMQ Dashboard:   http://localhost:${env.port}/admin/queues`);
    console.log(`💓 Health Check:       http://localhost:${env.port}/api/health\n`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('\n[Server] Gracefully shutting down...');
    server.close();
    if (worker) {
      await worker.close();
    }
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((err) => {
  console.error('Fatal bootstrap error:', err);
  process.exit(1);
});
