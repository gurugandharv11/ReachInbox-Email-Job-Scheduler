import { Request, Response } from 'express';
import axios from 'axios';
import { env } from '../config/env';
import prisma from '../db/prisma';
import { sendSlackTestMessage } from '../services/slack.service';

export function startSlackOAuth(req: Request, res: Response) {
  if (!env.slackClientId) {
    return res.status(400).json({
      error: 'SLACK_CLIENT_ID not configured in backend environment variables.',
    });
  }

  const userId = req.user?.id || 'default_user';
  const scopes = 'chat:write,incoming-webhook,channels:read';
  const slackAuthUrl = `https://slack.com/oauth/v2/authorize?client_id=${env.slackClientId}&scope=${scopes}&redirect_uri=${encodeURIComponent(
    env.slackRedirectUri
  )}&state=${userId}`;

  return res.redirect(slackAuthUrl);
}

export async function handleSlackOAuthCallback(req: Request, res: Response) {
  const code = req.query.code as string;
  const userId = (req.query.state as string) || req.user?.id;

  if (!code) {
    return res.redirect(`${env.frontendUrl}?slack_error=missing_code`);
  }

  try {
    const params = new URLSearchParams({
      client_id: env.slackClientId,
      client_secret: env.slackClientSecret,
      code,
      redirect_uri: env.slackRedirectUri,
    });

    const response = await axios.post('https://slack.com/api/oauth.v2.access', params.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    const data = response.data;
    if (!data.ok) {
      console.error('[Slack OAuth] Token exchange failed:', data.error);
      return res.redirect(`${env.frontendUrl}?slack_error=${data.error}`);
    }

    const accessToken = data.access_token;
    const botUserId = data.bot_user_id;
    const teamId = data.team?.id;
    const incomingWebhookUrl = data.incoming_webhook?.url;
    const channel = data.incoming_webhook?.channel || 'general';

    // Store in PostgreSQL User record
    if (userId) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          slackAccessToken: accessToken,
          slackBotUserId: botUserId,
          slackTeamId: teamId,
          slackIncomingWebhookUrl: incomingWebhookUrl,
          slackChannel: channel,
        },
      });
    }

    console.log(`[Slack OAuth] ✅ Successfully authorized Slack for user ${userId}. Team: ${teamId}`);
    return res.redirect(`${env.frontendUrl}?slack=connected`);
  } catch (error: any) {
    console.error('[Slack OAuth] Callback exception:', error.message);
    return res.redirect(`${env.frontendUrl}?slack_error=oauth_failed`);
  }
}

export async function connectSlackWebhook(req: Request, res: Response) {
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
          slackIncomingWebhookUrl: webhookUrl,
          slackChannel: channel || 'general',
        },
      });
    }

    return res.json({
      success: true,
      message: 'Slack webhook successfully saved.',
      connected: true,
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
          slackAccessToken: null,
          slackBotUserId: null,
          slackTeamId: null,
          slackIncomingWebhookUrl: null,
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

export async function testSlackNotification(req: Request, res: Response) {
  try {
    const userId = req.user?.id;
    const user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null;

    const token = user?.slackAccessToken;
    const webhookUrl = req.body.webhookUrl || user?.slackIncomingWebhookUrl;
    const channel = user?.slackChannel || req.body.channel || 'general';

    if (!token && !webhookUrl) {
      return res.status(400).json({
        error: 'No Slack authorization or webhook URL found. Connect Slack first.',
      });
    }

    await sendSlackTestMessage({ token: token || undefined, webhookUrl, channel });
    return res.json({ success: true, message: 'Live test alert successfully delivered to your Slack channel!' });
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
    const isConnected = Boolean(user?.slackAccessToken || user?.slackIncomingWebhookUrl);

    return res.json({
      connected: isConnected,
      hasOAuthToken: Boolean(user?.slackAccessToken),
      channel: user?.slackChannel || null,
      teamId: user?.slackTeamId || null,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
