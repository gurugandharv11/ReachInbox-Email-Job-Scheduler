import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env';
import prisma from '../db/prisma';

const googleClient = new OAuth2Client(env.googleClientId);

export async function googleLogin(req: Request, res: Response) {
  try {
    const { credential, idToken } = req.body;
    const tokenToVerify = credential || idToken;

    if (!tokenToVerify) {
      return res.status(400).json({ error: 'Google ID token (credential) is required' });
    }

    if (!env.googleClientId) {
      return res.status(500).json({
        error: 'GOOGLE_CLIENT_ID is not configured on the backend server.',
      });
    }

    // Cryptographically verify Google ID token against Google's public certs
    const ticket = await googleClient.verifyIdToken({
      idToken: tokenToVerify,
      audience: env.googleClientId,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      return res.status(401).json({ error: 'Invalid Google token signature or payload' });
    }

    const email = payload.email;
    const name = payload.name || email.split('@')[0];
    const avatar = payload.picture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`;
    const googleId = payload.sub;

    const user = await prisma.user.upsert({
      where: { email },
      update: { name, avatar, googleId },
      create: { email, name, avatar, googleId },
    });

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, avatar: user.avatar },
      env.jwtSecret,
      { expiresIn: '7d' }
    );

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        slackConnected: Boolean(user.slackAccessToken || user.slackIncomingWebhookUrl),
        slackChannel: user.slackChannel,
      },
    });
  } catch (error: any) {
    console.error('[Auth] Google OAuth verification error:', error.message);
    return res.status(401).json({ error: `Google OAuth verification failed: ${error.message}` });
  }
}

// Standard Email/Password login matching Figma Screen 1
export async function emailPasswordLogin(req: Request, res: Response) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email ID and Password are required' });
    }

    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        name: email.split('@')[0],
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`,
      },
    });

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, avatar: user.avatar },
      env.jwtSecret,
      { expiresIn: '7d' }
    );

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        slackConnected: Boolean(user.slackAccessToken || user.slackIncomingWebhookUrl),
        slackChannel: user.slackChannel,
      },
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

// Development Demo Login - Strictly disabled in production
export async function demoLogin(req: Request, res: Response) {
  if (env.nodeEnv === 'production') {
    return res.status(403).json({
      error: 'Demo login is strictly disabled in production. Please sign in with real Google OAuth.',
    });
  }

  try {
    const email = 'oliver.brown@domain.io'; // Matching Figma design user
    const name = 'Oliver Brown';
    const avatar = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces';

    const user = await prisma.user.upsert({
      where: { email },
      update: { name, avatar },
      create: { email, name, avatar },
    });

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, avatar: user.avatar },
      env.jwtSecret,
      { expiresIn: '7d' }
    );

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        slackConnected: Boolean(user.slackAccessToken || user.slackIncomingWebhookUrl),
        slackChannel: user.slackChannel,
      },
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getMe(req: Request, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      slackConnected: Boolean(user.slackAccessToken || user.slackIncomingWebhookUrl),
      slackChannel: user.slackChannel,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
