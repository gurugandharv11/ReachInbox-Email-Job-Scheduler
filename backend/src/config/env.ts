import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/reachinbox?schema=public',
  redisHost: process.env.REDIS_HOST || '127.0.0.1',
  redisPort: parseInt(process.env.REDIS_PORT || '6379', 10),
  redisPassword: process.env.REDIS_PASSWORD || undefined,
  workerConcurrency: parseInt(process.env.WORKER_CONCURRENCY || '5', 10),
  minDelayBetweenEmailsMs: parseInt(process.env.MIN_DELAY_BETWEEN_EMAILS_MS || '2000', 10),
  maxEmailsPerHour: parseInt(process.env.MAX_EMAILS_PER_HOUR || '50', 10),
  jwtSecret: process.env.JWT_SECRET || 'reachinbox-super-secret-jwt-key-2026',
  elasticsearchNode: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
  // Real Google OAuth
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  // Real Slack OAuth v2
  slackClientId: process.env.SLACK_CLIENT_ID || '',
  slackClientSecret: process.env.SLACK_CLIENT_SECRET || '',
  slackRedirectUri: process.env.SLACK_REDIRECT_URI || 'http://localhost:4000/api/slack/oauth/callback',
  slackDefaultWebhook: process.env.SLACK_DEFAULT_WEBHOOK || '',
  // Ethereal SMTP
  etherealUser: process.env.ETHEREAL_USER || '',
  etherealPass: process.env.ETHEREAL_PASS || '',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
};
