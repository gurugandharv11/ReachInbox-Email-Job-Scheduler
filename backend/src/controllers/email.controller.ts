import { Request, Response } from 'express';
import {
  scheduleEmails,
  getScheduledEmails,
  getSentEmails,
  getEmailStats,
  parseLeadsContent,
} from '../services/email.service';
import { searchEmails } from '../services/elasticsearch.service';
import prisma from '../db/prisma';

export async function scheduleEmailHandler(req: Request, res: Response) {
  try {
    const {
      senderEmail,
      recipients,
      subject,
      body,
      startTime,
      delayBetweenEmailsSeconds,
      hourlyLimit,
    } = req.body;

    let leadEmails: string[] = [];
    if (Array.isArray(recipients)) {
      leadEmails = recipients;
    } else if (typeof recipients === 'string') {
      leadEmails = await parseLeadsContent(recipients);
    }

    if (req.file) {
      const fileContent = req.file.buffer.toString('utf-8');
      const fileEmails = await parseLeadsContent(fileContent);
      leadEmails = Array.from(new Set([...leadEmails, ...fileEmails]));
    }

    if (leadEmails.length === 0) {
      return res.status(400).json({ error: 'No recipient email addresses provided or detected' });
    }

    if (!subject || !subject.trim()) {
      return res.status(400).json({ error: 'Subject is required' });
    }

    if (!body || !body.trim()) {
      return res.status(400).json({ error: 'Email body is required' });
    }

    const result = await scheduleEmails({
      userId: req.user?.id,
      senderEmail,
      recipients: leadEmails,
      subject,
      body,
      startTime,
      delayBetweenEmailsSeconds: delayBetweenEmailsSeconds ? Number(delayBetweenEmailsSeconds) : 0,
      hourlyLimit: hourlyLimit ? Number(hourlyLimit) : undefined,
    });

    return res.status(201).json({
      success: true,
      message: `Successfully scheduled ${result.totalScheduled} email(s)`,
      data: result,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function parseCsvHandler(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a CSV or TXT file' });
    }

    const content = req.file.buffer.toString('utf-8');
    const emails = await parseLeadsContent(content);

    return res.json({
      success: true,
      count: emails.length,
      emails,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getScheduledEmailsHandler(req: Request, res: Response) {
  try {
    const emails = await getScheduledEmails(req.user?.id);
    return res.json({
      success: true,
      count: emails.length,
      emails,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getSentEmailsHandler(req: Request, res: Response) {
  try {
    const emails = await getSentEmails(req.user?.id);
    return res.json({
      success: true,
      count: emails.length,
      emails,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function searchEmailsHandler(req: Request, res: Response) {
  try {
    const query = req.query.q as string | undefined;
    const status = req.query.status as string | undefined;
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const pageSize = req.query.pageSize ? parseInt(req.query.pageSize as string, 10) : 50;

    const results = await searchEmails({
      query: query || '',
      status,
      userId: req.user?.id,
      page,
      pageSize,
    });

    return res.json(results);
  } catch (error: any) {
    return res.status(503).json({
      error: error.message || 'Elasticsearch search service is unavailable',
      service: 'elasticsearch',
    });
  }
}

export async function getEmailByIdHandler(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const email = await prisma.email.findUnique({ where: { id } });

    if (!email) {
      return res.status(404).json({ error: 'Email not found' });
    }

    return res.json({ success: true, email });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getStatsHandler(req: Request, res: Response) {
  try {
    const stats = await getEmailStats(req.user?.id);
    return res.json(stats);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getSendersHandler(req: Request, res: Response) {
  try {
    const senders = await prisma.sender.findMany({
      select: { id: true, email: true, name: true, isDefault: true },
    });
    return res.json({ success: true, senders });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
