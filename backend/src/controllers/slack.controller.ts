import { Request, Response } from 'express';
import prisma from '../db/prisma';
import { sendSlackTestNotification } from '../services/slack.service';

export async function connectSlack(req: Request, res: Response) {
  try {
    const { webhookUrl, channel } = req.body;
    const userId = req.user?.id;

    if (!webhookUrl || !webhookUrl.startsWith('https://hooks.slack.com/')) {
      return res.status(400).json({ error: 'A valid Slack Incoming Webhook URL is required' });
    }

    if (userId) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          slackWebhookUrl: webhookUrl,
          slackChannel: channel || 'general',
        },
      });
    }

    return res.json({
      success: true,
      message: 'Slack successfully connected! Live notifications enabled.',
      connected: true,
      channel: channel || 'general',
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function disconnectSlack(req: Request, res: Response) {
  try {
    const userId = req.user?.id;

    if (userId) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          slackWebhookUrl: null,
          slackChannel: null,
        },
      });
    }

    return res.json({
      success: true,
      message: 'Slack disconnected. Notifications disabled.',
      connected: false,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function testSlack(req: Request, res: Response) {
  try {
    const { webhookUrl } = req.body;
    const targetUrl = webhookUrl || req.user ? (await prisma.user.findUnique({ where: { id: req.user!.id } }))?.slackWebhookUrl : null;

    if (!targetUrl) {
      return res.status(400).json({ error: 'No Slack webhook URL provided or connected' });
    }

    const result = await sendSlackTestNotification(targetUrl);
    if (!result.success) {
      return res.status(400).json(result);
    }

    return res.json(result);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getSlackStatus(req: Request, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.json({ connected: false });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    return res.json({
      connected: Boolean(user?.slackWebhookUrl),
      channel: user?.slackChannel || null,
      webhookUrl: user?.slackWebhookUrl ? '••••••••' + user.slackWebhookUrl.slice(-8) : null,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
