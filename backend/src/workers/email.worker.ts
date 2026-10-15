import { Worker, Job } from 'bullmq';
import { EMAIL_QUEUE_NAME, EmailJobData, emailQueue } from '../queues/email.queue';
import { redisConnectionOptions } from '../config/redis';
import { env } from '../config/env';
import prisma from '../db/prisma';
import { sendMail } from '../services/smtp.service';
import { checkAndIncrementRateLimit } from '../services/rateLimiter.service';
import { updateEmailStatusInES } from '../services/elasticsearch.service';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function processEmailJob(job: Job<EmailJobData>): Promise<any> {
  const { emailId, senderEmail, recipient, subject, body, hourlyLimit, delayMs, userId } = job.data;
  console.log(`[Worker] Picked up job ${job.id} for recipient ${recipient} (sender: ${senderEmail})`);

  // 1. Idempotency Check in DB
  const emailRecord = await prisma.email.findUnique({
    where: { id: emailId },
  });

  if (!emailRecord) {
    console.warn(`[Worker] Email record ${emailId} not found in DB. Skipping job.`);
    return { skipped: true, reason: 'Record not found' };
  }

  if (emailRecord.status === 'SENT') {
    console.log(`[Worker] Idempotency guard: Email ${emailId} has already been SENT. Skipping duplicate dispatch.`);
    return { skipped: true, reason: 'Already sent' };
  }

  // 2. Rate Limiting Check (Atomic Redis Counter)
  const rateLimitResult = await checkAndIncrementRateLimit(senderEmail, hourlyLimit, userId);

  if (!rateLimitResult.allowed) {
    const rescheduleDelay = rateLimitResult.rescheduleDelayMs || 3600000;
    const nextExecutionDate = new Date(Date.now() + rescheduleDelay);

    console.warn(
      `[Worker] ⚠️ Rate limit exceeded for ${senderEmail} (${rateLimitResult.currentCount} > ${rateLimitResult.hourlyLimit}). Rescheduling job to next window in ${Math.round(
        rescheduleDelay / 1000
      )}s (${nextExecutionDate.toISOString()})`
    );

    // Update email scheduledAt in DB
    await prisma.email.update({
      where: { id: emailId },
      data: {
        scheduledAt: nextExecutionDate,
        attempts: { increment: 1 },
      },
    });

    // Reschedule in BullMQ with remaining delay (Do NOT fail or drop!)
    await emailQueue.add('send-email', job.data, {
      delay: rescheduleDelay,
      jobId: `email_${emailId}_rescheduled_${Date.now()}`,
    });

    return {
      rescheduled: true,
      rescheduleDelayMs: rescheduleDelay,
      nextWindow: nextExecutionDate.toISOString(),
    };
  }

  // 3. Mark as PROCESSING in DB
  await prisma.email.update({
    where: { id: emailId },
    data: { status: 'PROCESSING' },
  });

  // 4. Minimum Delay Between Each Email (mimic provider throttling)
  const throttleMs = delayMs && delayMs > 0 ? delayMs : env.minDelayBetweenEmailsMs;
  if (throttleMs > 0) {
    console.log(`[Worker] Throttling for ${throttleMs}ms before sending to ${recipient}...`);
    await sleep(throttleMs);
  }

  // 5. Send Email via Fake SMTP (Ethereal)
  try {
    const sendResult = await sendMail({
      from: senderEmail,
      to: recipient,
      subject,
      html: body,
      text: body,
    });

    const sentAt = new Date();
    const previewUrl = sendResult.previewUrl || null;

    // 6. Update DB Status to SENT
    await prisma.email.update({
      where: { id: emailId },
      data: {
        status: 'SENT',
        sentAt,
        etherealPreviewUrl: previewUrl,
        errorMessage: null,
      },
    });

    // 7. Update Elasticsearch
    await updateEmailStatusInES(emailId, 'SENT', sentAt, previewUrl);

    console.log(`[Worker] ✅ Successfully sent email ${emailId} to ${recipient}. Preview: ${previewUrl || 'N/A'}`);

    return {
      success: true,
      emailId,
      messageId: sendResult.messageId,
      previewUrl,
    };
  } catch (error: any) {
    console.error(`[Worker] ❌ Failed to send email ${emailId} to ${recipient}: ${error.message}`);

    // Update DB Status to FAILED
    await prisma.email.update({
      where: { id: emailId },
      data: {
        status: 'FAILED',
        errorMessage: error.message,
        attempts: { increment: 1 },
      },
    });

    // Update Elasticsearch
    await updateEmailStatusInES(emailId, 'FAILED', null, null, error.message);

    throw error;
  }
}

export function startEmailWorker() {
  const worker = new Worker<EmailJobData>(EMAIL_QUEUE_NAME, processEmailJob, {
    connection: redisConnectionOptions,
    concurrency: env.workerConcurrency,
  });

  worker.on('ready', () => {
    console.log(`[Worker] Email Worker ready with concurrency: ${env.workerConcurrency}`);
  });

  worker.on('completed', (job) => {
    console.log(`[Worker] Job ${job.id} completed.`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[Worker] Job ${job?.id} failed with error:`, err.message);
  });

  worker.on('error', (err) => {
    console.error('[Worker] Worker internal error:', err.message);
  });

  return worker;
}

// Allow running as a standalone process (e.g. `npm run worker`)
if (require.main === module) {
  console.log('[Worker] Starting standalone email worker...');
  startEmailWorker();
}
