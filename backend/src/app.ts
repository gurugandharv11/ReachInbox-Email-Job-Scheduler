import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import authRoutes from './routes/auth.routes';
import emailRoutes from './routes/email.routes';
import slackRoutes from './routes/slack.routes';
import healthRoutes from './routes/health.routes';
import { bullBoardRouter } from './queues/bullBoard';
import { errorHandler } from './middlewares/errorHandler';

export function createApp() {
  const app = express();

  // CORS configuration
  app.use(
    cors({
      origin: [env.frontendUrl, 'http://localhost:3000', 'http://localhost:5173', 'http://127.0.0.1:3000', 'http://127.0.0.1:5173'],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/emails', emailRoutes);
  app.use('/api/slack', slackRoutes);
  app.use('/api/health', healthRoutes);

  // Live BullMQ Dashboard
  app.use('/admin/queues', bullBoardRouter);

  // Root welcome
  app.get('/', (req, res) => {
    res.json({
      name: 'ReachInbox Email Scheduler Service',
      version: '1.0.0',
      dashboard: '/admin/queues',
      docs: {
        health: '/api/health',
        emails: '/api/emails/scheduled',
      },
    });
  });

  // Global Error Handler
  app.use(errorHandler);

  return app;
}

export default createApp;
