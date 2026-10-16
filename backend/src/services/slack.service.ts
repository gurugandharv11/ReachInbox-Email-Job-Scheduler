import { WebClient } from '@slack/web-api';
import axios from 'axios';
import { env } from '../config/env';
import prisma from '../db/prisma';

export interface RateLimitAlertData {
  senderEmail: string;
  hourWindow: string;
  hourlyLimit: number;
  currentCount: number;
  nextWindowTimestamp: number;
}

export async function sendSlackRateLimitAlert(data: RateLimitAlertData, userId?: string): Promise<boolean> {
  let user = null;
  if (userId) {
    user = await prisma.user.findUnique({ where: { id: userId } });
  }

  // If no user-specific Slack, find any tenant user who connected Slack
  if (!user || (!user.slackAccessToken && !user.slackIncomingWebhookUrl)) {
    user = await prisma.user.findFirst({
      where: {
        OR: [
          { slackAccessToken: { not: null } },
          { slackIncomingWebhookUrl: { not: null } },
        ],
      },
    });
  }

  const token = user?.slackAccessToken;
  const webhookUrl = user?.slackIncomingWebhookUrl || env.slackDefaultWebhook;
  const channel = user?.slackChannel || 'general';

  // If user hasn't connected Slack, gracefully skip without crashing
  if (!token && !webhookUrl) {
    console.log(`[Slack] Rate limit reached for ${data.senderEmail}, but no Slack token/webhook connected. Skipping alert.`);
    return false;
  }

  const nextWindowDate = new Date(data.nextWindowTimestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const blocks = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: '🚨 ReachInbox Hourly Rate Limit Reached',
        emoji: true,
      },
    },
    {
      type: 'section',
      fields: [
        {
          type: 'mrkdwn',
          text: `*Sender:*\n\`${data.senderEmail}\``,
        },
        {
          type: 'mrkdwn',
          text: `*Hourly Limit:*\n${data.hourlyLimit} emails/hr`,
        },
        {
          type: 'mrkdwn',
          text: `*Window Volume:*\n${data.currentCount} emails`,
        },
        {
          type: 'mrkdwn',
          text: `*Rescheduled To:*\n~${nextWindowDate}`,
        },
      ],
    },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: 'ℹ️ Jobs are automatically delayed into the next hour window without dropping any leads.',
        },
      ],
    },
  ];

  try {
    // Priority 1: Real Slack OAuth Bot Token
    if (token) {
      const client = new WebClient(token);
      await client.chat.postMessage({
        channel,
        text: `⚠️ Rate limit exceeded for ${data.senderEmail}!`,
        blocks,
      });
      console.log(`[Slack] ✅ Live rate limit alert posted via Slack Bot Token to channel ${channel}`);
      return true;
    }

    // Priority 2: Real Slack Authorized Webhook
    if (webhookUrl) {
      await axios.post(
        webhookUrl,
        {
          text: `⚠️ Rate limit exceeded for ${data.senderEmail}!`,
          blocks,
        },
        { headers: { 'Content-Type': 'application/json' }, timeout: 5000 }
      );
      console.log(`[Slack] ✅ Live rate limit alert delivered via Slack Webhook.`);
      return true;
    }

    return false;
  } catch (error: any) {
    console.error(`[Slack] Failed to dispatch rate-limit alert: ${error.message}`);
    return false;
  }
}

export async function sendSlackTestMessage(target: { token?: string; webhookUrl?: string; channel?: string }) {
  const blocks = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: '🚀 ReachInbox Slack Integration Connected',
        emoji: true,
      },
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: 'Your Slack notifications are live! You will receive instant notifications whenever a sender reaches their hourly dispatch limit.',
      },
    },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: `*Delivered At:* ${new Date().toISOString()}`,
        },
      ],
    },
  ];

  if (target.token) {
    const client = new WebClient(target.token);
    return client.chat.postMessage({
      channel: target.channel || 'general',
      text: '🚀 ReachInbox Slack Integration Live Test',
      blocks,
    });
  }

  if (target.webhookUrl) {
    return axios.post(
      target.webhookUrl,
      {
        text: '🚀 ReachInbox Slack Integration Live Test',
        blocks,
      },
      { headers: { 'Content-Type': 'application/json' }, timeout: 5000 }
    );
  }

  throw new Error('No Slack OAuth token or webhook URL available for testing');
}
