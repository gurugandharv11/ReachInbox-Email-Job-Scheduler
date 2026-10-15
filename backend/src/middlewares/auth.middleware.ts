import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string;
  avatar?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, env.jwtSecret) as AuthenticatedUser;
      req.user = decoded;
      return next();
    } catch (err) {
      return res.status(401).json({ error: 'Invalid or expired authentication token' });
    }
  }

  // In development / demo mode, attach default demo user if header is omitted
  req.user = {
    id: 'demo-user-id',
    email: 'demo@reachinbox.ai',
    name: 'ReachInbox Demo User',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=ReachInbox',
  };

  next();
}
