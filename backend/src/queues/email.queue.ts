import { Queue } from 'bullmq';
import { redisConnectionOptions } from '../config/redis';
import prisma from '../db/prisma';

export const EMAIL_QUEUE_NAME = 'email-queue';

export interface EmailJobData {
  emailId: string;
  userId?: string;
  senderEmail: string;
  recipient: string;
  subject: string;
  body: string;
  hourlyLimit?: number;
  delayMs?: number;
}

export const emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
  connection: redisConnectionOptions,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: { count: 1000 },
    removeOnFail: { count: 1000 },
  },
});

emailQueue.on('error', (err) => {
  console.error('[EmailQueue] Queue Error:', err.message);
});

export async function addEmailJob(data: EmailJobData, scheduledAt: Date): Promise<string> {
  const now = Date.now();
  const delay = Math.max(0, scheduledAt.getTime() - now);
  const jobId = `email_${data.emailId}`;

  await emailQueue.add('send-email', data, {
    delay,
    jobId,
  });

  console.log(`[EmailQueue] Scheduled job ${jobId} for recipient ${data.recipient} with delay ${delay}ms (${new Date(scheduledAt).toISOString()})`);
  return jobId;
}

export async function removeEmailJob(emailId: string): Promise<boolean> {
  const jobId = `email_${emailId}`;
  const job = await emailQueue.getJob(jobId);
  if (job) {
    await job.remove();
    console.log(`[EmailQueue] Removed job ${jobId}`);
    return true;
  }
  return false;
}

export async function getQueueMetrics() {
  const [waiting, active, delayed, completed, failed] = await Promise.all([
    emailQueue.getWaitingCount(),
    emailQueue.getActiveCount(),
    emailQueue.getDelayedCount(),
    emailQueue.getCompletedCount(),
    emailQueue.getFailedCount(),
  ]);

  return { waiting, active, delayed, completed, failed };
}

/**
 * Reconcile pending jobs on system startup.
 * Ensures future scheduled emails are still sent at the right time
 * and not duplicated or restarted from scratch.
 */
export async function reconcilePendingJobs(): Promise<void> {
  try {
    const scheduledEmails = await prisma.email.findMany({
      where: { status: 'SCHEDULED' },
    });

    console.log(`[EmailQueue] Reconciling ${scheduledEmails.length} pending scheduled emails on startup...`);

    for (const email of scheduledEmails) {
      const jobId = `email_${email.id}`;
      const existingJob = await emailQueue.getJob(jobId);

      if (!existingJob) {
        // Enqueue delayed job with remaining delay
        const now = Date.now();
        const remainingDelay = Math.max(0, email.scheduledAt.getTime() - now);

        await emailQueue.add(
          'send-email',
          {
            emailId: email.id,
            userId: email.userId || undefined,
            senderEmail: email.senderEmail,
            recipient: email.recipient,
            subject: email.subject,
            body: email.body,
            hourlyLimit: email.hourlyLimit,
            delayMs: email.delayMs,
          },
          {
            delay: remainingDelay,
            jobId,
          }
        );
        console.log(`[EmailQueue] Restored pending job ${jobId} with remaining delay ${remainingDelay}ms`);
      }
    }
  } catch (err: any) {
    console.error(`[EmailQueue] Error during reconciliation: ${err.message}`);
  }
}
