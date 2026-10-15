import prisma from '../db/prisma';
import { addEmailJob } from '../queues/email.queue';
import { indexEmail } from './elasticsearch.service';
import { getTransporter } from './smtp.service';
import { env } from '../config/env';

export interface ScheduleCampaignRequest {
  userId?: string;
  senderEmail?: string;
  recipients: string[];
  subject: string;
  body: string;
  startTime?: string | Date;
  delayBetweenEmailsSeconds?: number;
  hourlyLimit?: number;
}

export async function parseLeadsContent(content: string): Promise<string[]> {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const matches = content.match(emailRegex) || [];
  const uniqueEmails = Array.from(new Set(matches.map((e) => e.trim().toLowerCase())));
  return uniqueEmails;
}

export async function scheduleEmails(payload: ScheduleCampaignRequest) {
  const {
    userId,
    recipients,
    subject,
    body,
    startTime,
    delayBetweenEmailsSeconds = 0,
    hourlyLimit = env.maxEmailsPerHour,
  } = payload;

  if (!recipients || recipients.length === 0) {
    throw new Error('At least one recipient email is required');
  }

  // Determine sender
  let senderEmail = payload.senderEmail;
  if (!senderEmail) {
    const { senderAddress } = await getTransporter();
    const match = senderAddress.match(/<([^>]+)>/);
    senderEmail = match ? match[1] : senderAddress;
  }

  const startTimestamp = startTime ? new Date(startTime).getTime() : Date.now();
  const delayMs = Math.max(0, delayBetweenEmailsSeconds * 1000);

  const scheduledEmails = [];

  for (let i = 0; i < recipients.length; i++) {
    const recipient = recipients[i].trim();
    if (!recipient) continue;

    // Calculate staggered scheduled time for each lead
    const scheduledTimestamp = startTimestamp + i * delayMs;
    const scheduledAt = new Date(scheduledTimestamp);

    // 1. Create Email Record in DB
    const emailRecord = await prisma.email.create({
      data: {
        userId: userId || null,
        senderEmail,
        recipient,
        subject,
        body,
        status: 'SCHEDULED',
        scheduledAt,
        delayMs,
        hourlyLimit,
      },
    });

    // 2. Add Delayed Job to BullMQ
    const jobId = await addEmailJob(
      {
        emailId: emailRecord.id,
        userId: userId || undefined,
        senderEmail,
        recipient,
        subject,
        body,
        hourlyLimit,
        delayMs,
      },
      scheduledAt
    );

    // Save jobId in record
    await prisma.email.update({
      where: { id: emailRecord.id },
      data: { jobId },
    });

    // 3. Index in Elasticsearch
    indexEmail(emailRecord).catch((err) =>
      console.warn(`[Elasticsearch] Background index failed: ${err.message}`)
    );

    scheduledEmails.push({
      id: emailRecord.id,
      recipient,
      scheduledAt: emailRecord.scheduledAt,
      jobId,
    });
  }

  return {
    totalScheduled: scheduledEmails.length,
    senderEmail,
    emails: scheduledEmails,
  };
}

export async function getScheduledEmails(userId?: string) {
  const where: any = { status: 'SCHEDULED' };
  if (userId) where.userId = userId;

  return prisma.email.findMany({
    where,
    orderBy: { scheduledAt: 'asc' },
  });
}

export async function getSentEmails(userId?: string) {
  const where: any = { status: { in: ['SENT', 'FAILED'] } };
  if (userId) where.userId = userId;

  return prisma.email.findMany({
    where,
    orderBy: { sentAt: 'desc' },
  });
}

export async function getEmailStats(userId?: string) {
  const where: any = {};
  if (userId) where.userId = userId;

  const [scheduled, sent, failed] = await Promise.all([
    prisma.email.count({ where: { ...where, status: 'SCHEDULED' } }),
    prisma.email.count({ where: { ...where, status: 'SENT' } }),
    prisma.email.count({ where: { ...where, status: 'FAILED' } }),
  ]);

  return { scheduled, sent, failed, total: scheduled + sent + failed };
}
