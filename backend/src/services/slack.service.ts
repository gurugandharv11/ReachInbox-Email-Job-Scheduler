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
  let webhookUrl = env.slackDefaultWebhook;

  // Check if user has connected a Slack webhook
  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user?.slackWebhookUrl) {
      webhookUrl = user.slackWebhookUrl;
    }
  }

  // If no user-specific webhook, check if any user has connected Slack
  if (!webhookUrl) {
    const userWithSlack = await prisma.user.findFirst({
      where: { slackWebhookUrl: { not: null } },
    });
    if (userWithSlack?.slackWebhookUrl) {
      webhookUrl = userWithSlack.slackWebhookUrl;
    }
  }

  // If still no Slack connected, gracefully do nothing (requirement: no crash)
  if (!webhookUrl) {
    console.log(`[Slack] Rate limit reached for ${data.senderEmail}, but no Slack webhook is connected. Skipping notification.`);
    return false;
  }

  const nextWindowDate = new Date(data.nextWindowTimestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const messagePayload = {
    text: `⚠️ Rate limit exceeded for sender ${data.senderEmail}!`,
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '🚨 ReachInbox Rate Limit Exceeded',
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
            text: `*Hourly Limit:*\n${data.hourlyLimit} emails/hour`,
          },
          {
            type: 'mrkdwn',
            text: `*Attempted In Window:*\n${data.currentCount} emails`,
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
            text: 'ℹ️ Jobs have been delayed into the next hour window without dropping any leads.',
          },
        ],
      },
    ],
  };

  try {
    const response = await axios.post(webhookUrl, messagePayload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 5000,
    });
    console.log(`[Slack] Live rate limit alert delivered successfully. Response: ${response.status}`);
    return true;
  } catch (error: any) {
    console.error(`[Slack] Failed to deliver alert to webhook: ${error.message}`);
    return false;
  }
}

export async function sendSlackTestNotification(webhookUrl: string): Promise<{ success: boolean; message: string }> {
  if (!webhookUrl) {
    return { success: false, message: 'Webhook URL is required' };
  }

  const messagePayload = {
    text: '🚀 ReachInbox Slack Integration Connected!',
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '🚀 ReachInbox Notification Test',
          emoji: true,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: 'Your Slack notifications are successfully connected! You will receive live alerts whenever an email sender hits their configured hourly limit.',
        },
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `*Timestamp:* ${new Date().toISOString()}`,
          },
        ],
      },
    ],
  };

  try {
    await axios.post(webhookUrl, messagePayload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 5000,
    });
    return { success: true, message: 'Test notification sent successfully!' };
  } catch (error: any) {
    return { success: false, message: `Failed to send to Slack: ${error.response?.data || error.message}` };
  }
}
