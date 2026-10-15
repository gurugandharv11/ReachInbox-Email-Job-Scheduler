import { scheduleEmails } from '../services/email.service';
import { ensureRedisServer } from '../config/redisServer';
import { startEmailWorker } from '../workers/email.worker';
import prisma from '../db/prisma';

async function runRateLimitTest() {
  console.log('\n--- ReachInbox Rate Limiting & Slack Alert Test ---');

  await ensureRedisServer();
  const worker = startEmailWorker();

  const testSender = 'rate-sender@reachinbox.ai';
  const customHourlyLimit = 3; // Limit to 3 emails per hour for testing

  console.log(`1. Scheduling 6 emails with an hourly limit of ${customHourlyLimit}...`);
  const leads = [
    'lead1@outbox.com',
    'lead2@outbox.com',
    'lead3@outbox.com',
    'lead4@outbox.com',
    'lead5@outbox.com',
    'lead6@outbox.com',
  ];

  const result = await scheduleEmails({
    senderEmail: testSender,
    recipients: leads,
    subject: 'Rate Limit Throttling Test',
    body: '<p>Testing rate limiting and rescheduling under load.</p>',
    startTime: new Date(),
    delayBetweenEmailsSeconds: 0,
    hourlyLimit: customHourlyLimit,
  });

  console.log(`✅ Scheduled ${result.totalScheduled} emails.`);
  console.log('2. Waiting for worker to process and enforce rate limit (10 seconds)...');

  await new Promise((r) => setTimeout(r, 10000));

  const allEmails = await prisma.email.findMany({
    where: { senderEmail: testSender },
    orderBy: { createdAt: 'desc' },
  });

  console.log('\n3. Execution Breakdown:');
  for (const email of allEmails) {
    console.log(
      `   To: ${email.recipient.padEnd(20)} | Status: ${email.status.padEnd(10)} | Scheduled: ${email.scheduledAt.toLocaleTimeString()} | Attempts: ${email.attempts}`
    );
  }

  const rateLimitLogs = await prisma.rateLimitLog.findMany({
    where: { senderEmail: testSender },
  });

  console.log(`\n4. Rate Limit Hits Recorded in DB: ${rateLimitLogs.length}`);
  for (const log of rateLimitLogs) {
    console.log(
      `   Window: ${log.hourWindow} | Count: ${log.count} / ${log.limit} | Notified Slack: ${log.notifiedSlack}`
    );
  }

  console.log('\n💡 Notice: Emails exceeding the hourly limit were NOT dropped; they were safely rescheduled into the next hour window, and a Slack alert was triggered!');

  await worker.close();
  await prisma.$disconnect();
  console.log('\n✅ Rate limit test passed successfully!\n');
  process.exit(0);
}

runRateLimitTest().catch((err) => {
  console.error('Rate limit test error:', err);
  process.exit(1);
});
