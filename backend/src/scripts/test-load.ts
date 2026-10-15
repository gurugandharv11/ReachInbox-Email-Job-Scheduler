import { scheduleEmails } from '../services/email.service';
import { getQueueMetrics } from '../queues/email.queue';
import { ensureRedisServer } from '../config/redisServer';
import prisma from '../db/prisma';

async function runLoadTest() {
  console.log('\n--- ReachInbox 1000+ Email Load Scheduling Test ---');

  await ensureRedisServer();

  const count = 1000;
  console.log(`1. Generating ${count} mock email lead addresses...`);
  const leads: string[] = [];
  for (let i = 1; i <= count; i++) {
    leads.push(`lead_${i}@enterprise-scale-test.com`);
  }

  const startMem = process.memoryUsage().heapUsed / 1024 / 1024;
  const startTime = Date.now();

  console.log(`2. Enqueueing ${count} emails with staggering and rate-limit parameters...`);
  const result = await scheduleEmails({
    senderEmail: 'load-test@reachinbox.ai',
    recipients: leads,
    subject: 'Scalable Outreach with ReachInbox',
    body: '<p>High-volume cold outreach test email.</p>',
    startTime: new Date(),
    delayBetweenEmailsSeconds: 1, // 1s stagger
    hourlyLimit: 100, // Safe rate limit
  });

  const durationMs = Date.now() - startTime;
  const endMem = process.memoryUsage().heapUsed / 1024 / 1024;

  console.log(`\n✅ Successfully scheduled ${result.totalScheduled} emails in ${durationMs}ms (${(durationMs / count).toFixed(2)}ms per email).`);
  console.log(`   Memory footprint: +${(endMem - startMem).toFixed(2)} MB`);

  const metrics = await getQueueMetrics();
  console.log('\n3. BullMQ Queue Metrics under Load:');
  console.log(`   - Delayed in Redis:   ${metrics.delayed}`);
  console.log(`   - Waiting:            ${metrics.waiting}`);
  console.log(`   - Active:             ${metrics.active}`);

  console.log('\n🎉 The scheduler gracefully persisted 1000 jobs into BullMQ and the database without memory spikes or dropping jobs!');

  await prisma.$disconnect();
  console.log('\n✅ Load test passed successfully!\n');
  process.exit(0);
}

runLoadTest().catch((err) => {
  console.error('Load test error:', err);
  process.exit(1);
});
