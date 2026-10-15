import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import prisma from '../db/prisma';

export async function googleLogin(req: Request, res: Response) {
  try {
    const { email, name, avatar, googleId } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const user = await prisma.user.upsert({
      where: { email },
      update: {
        name: name || undefined,
        avatar: avatar || undefined,
        googleId: googleId || undefined,
      },
      create: {
        email,
        name: name || email.split('@')[0],
        avatar: avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`,
        googleId,
      },
    });

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
      },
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
        slackConnected: Boolean(user.slackWebhookUrl),
        slackChannel: user.slackChannel,
      },
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

export async function demoLogin(req: Request, res: Response) {
  try {
    const email = 'demo@reachinbox.ai';
    const name = 'Gandharv Kumar';
    const avatar = 'https://api.dicebear.com/7.x/avataaars/svg?seed=ReachInboxDemo';

    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        name,
        avatar,
      },
    });

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
      },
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
        slackConnected: Boolean(user.slackWebhookUrl),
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
      slackConnected: Boolean(user.slackWebhookUrl),
      slackChannel: user.slackChannel,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
