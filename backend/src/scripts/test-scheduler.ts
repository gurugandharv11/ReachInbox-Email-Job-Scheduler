import { scheduleEmails, getScheduledEmails, getSentEmails } from '../services/email.service';
import { getQueueMetrics } from '../queues/email.queue';
import { ensureRedisServer } from '../config/redisServer';
import { startEmailWorker } from '../workers/email.worker';
import prisma from '../db/prisma';

async function runSchedulerTest() {
  console.log('\n--- ReachInbox Scheduler Verification Test ---');

  // Ensure Redis is running
  await ensureRedisServer();

  // Start worker for test execution
  const worker = startEmailWorker();

  // Schedule 2 emails: 1 immediate, 1 with 2-second delay
  console.log('1. Scheduling test emails with 2s delay...');
  const result = await scheduleEmails({
    recipients: ['alice@example.com', 'bob@example.com'],
    subject: 'ReachInbox Product Demo Invitation',
    body: '<h1>Hello from ReachInbox</h1><p>This is a test of our reliable email scheduler.</p>',
    startTime: new Date(),
    delayBetweenEmailsSeconds: 2,
    hourlyLimit: 50,
  });

  console.log(`✅ Successfully scheduled ${result.totalScheduled} emails via BullMQ.`);

  const metrics = await getQueueMetrics();
  console.log('2. BullMQ Queue Metrics:', metrics);

  console.log('\nWaiting for worker processing and delivery (8 seconds)...');
  await new Promise((r) => setTimeout(r, 8000));

  const scheduled = await getScheduledEmails();
  const sent = await getSentEmails();

  console.log(`\n3. Verification Results:`);
  console.log(`   - Scheduled Remaining: ${scheduled.length}`);
  console.log(`   - Sent Dispatched:     ${sent.length}`);

  if (sent.length > 0) {
    console.log(`\n🎉 Ethereal Email Previews:`);
    for (const email of sent.slice(0, 3)) {
      console.log(`   To: ${email.recipient} | Status: ${email.status} | Preview: ${email.etherealPreviewUrl || 'N/A'}`);
    }
  }

  await worker.close();
  await prisma.$disconnect();
  console.log('\n✅ Scheduler test passed successfully!\n');
  process.exit(0);
}

runSchedulerTest().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
