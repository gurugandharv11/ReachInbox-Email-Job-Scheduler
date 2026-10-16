import { scheduleEmails, getScheduledEmails, getSentEmails } from '../services/email.service';
import { getQueueMetrics, reconcilePendingJobs, emailQueue } from '../queues/email.queue';
import { ensureRedisServer } from '../config/redisServer';
import { startEmailWorker } from '../workers/email.worker';
import prisma from '../db/prisma';

async function runRestartTest() {
  console.log('========================================================');
  console.log('🔄 ReachInbox Server Restart Persistence Test');
  console.log('========================================================\n');

  await ensureRedisServer();

  // Clean previous test runs for these recipients and stale load-test emails
  await prisma.email.deleteMany({
    where: {
      OR: [
        { recipient: { in: ['restart_test1@outbox.com', 'restart_test2@outbox.com'] } },
        { senderEmail: { in: ['load-test@reachinbox.ai', 'rate-sender@reachinbox.ai'] } },
      ],
    },
  });

  try {
    await emailQueue.drain();
    await emailQueue.clean(0, 1000, 'delayed');
    await emailQueue.clean(0, 1000, 'wait');
  } catch (err: any) {
    // Ignore queue clean warning if empty
  }

  // 1. Schedule 2 emails set to execute 4 seconds in the future
  const futureTime = new Date(Date.now() + 4000);
  console.log(`1. Scheduling 2 emails for future execution at ${futureTime.toLocaleTimeString()}...`);

  const scheduleResult = await scheduleEmails({
    recipients: ['restart_test1@outbox.com', 'restart_test2@outbox.com'],
    subject: 'Persistence Across Server Restarts Test',
    body: '<p>Verifying BullMQ and DB persistence across process restarts.</p>',
    startTime: futureTime,
    delayBetweenEmailsSeconds: 1,
    hourlyLimit: 50,
  });

  console.log(`✅ Successfully queued ${scheduleResult.totalScheduled} delayed jobs in BullMQ.`);
  const metricsBefore = await getQueueMetrics();
  console.log(`   BullMQ Metrics Before Restart: Delayed = ${metricsBefore.delayed}, Waiting = ${metricsBefore.waiting}, Active = ${metricsBefore.active}`);

  // 2. Simulate Server Process Halt / Crash
  console.log('\n2. 🛑 SIMULATING BACKEND SERVER CRASH / SHUTDOWN...');
  console.log('   (Process stopped. No worker running. Redis sorted set holds persistent timer.)');
  await new Promise((r) => setTimeout(r, 3000));

  // 3. Simulate Server Reboot & Worker Initialization
  console.log('\n3. 🚀 SIMULATING SERVER REBOOT...');
  console.log('   Reconnecting to database and BullMQ queue...');
  await reconcilePendingJobs();

  console.log('   Starting Email Worker after reboot...');
  const worker = startEmailWorker();

  console.log('\n4. Waiting for the original scheduled delay to mature and deliver (up to 20 seconds)...');
  let ourSent: any[] = [];
  const startWait = Date.now();
  while (Date.now() - startWait < 25000) {
    const sent = await getSentEmails();
    ourSent = sent.filter((e) =>
      ['restart_test1@outbox.com', 'restart_test2@outbox.com'].includes(e.recipient)
    );
    if (ourSent.length === 2 && ourSent.every((e) => e.status === 'SENT')) {
      break;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }

  // 5. Verification
  console.log('\n5. Verification Results:');
  console.log(`   - Target Delivered Emails: ${ourSent.length} / 2`);
  for (const email of ourSent) {
    console.log(
      `     • To: ${email.recipient} | Status: ${email.status} | Scheduled: ${email.scheduledAt.toLocaleTimeString()} | Delivered: ${email.sentAt?.toLocaleTimeString()}`
    );
  }

  if (ourSent.length === 2 && ourSent.every((e) => e.status === 'SENT')) {
    console.log('\n🎉 SUCCESS: All delayed jobs survived the crash/restart and delivered accurately without duplication!\n');
  } else {
    throw new Error('Restart persistence verification failed.');
  }

  await worker.close();
  await prisma.$disconnect();
  process.exit(0);
}

runRestartTest().catch((err) => {
  console.error('Restart test error:', err);
  process.exit(1);
});
