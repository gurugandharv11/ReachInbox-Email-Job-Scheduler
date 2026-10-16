import { Router } from 'express';
import {
  startSlackOAuth,
  handleSlackOAuthCallback,
  connectSlackWebhook,
  disconnectSlack,
  testSlackNotification,
  getSlackStatus,
} from '../controllers/slackOAuth.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

// Public OAuth callback from Slack servers
router.get('/oauth/callback', handleSlackOAuthCallback);

// Protected endpoints
router.get('/oauth/start', authMiddleware, startSlackOAuth);
router.post('/connect-webhook', authMiddleware, connectSlackWebhook);
router.post('/disconnect', authMiddleware, disconnectSlack);
router.post('/test', authMiddleware, testSlackNotification);
router.get('/status', authMiddleware, getSlackStatus);

export default router;
