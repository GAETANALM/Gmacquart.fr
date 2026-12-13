import type { NextFunction, Request, Response } from 'express';
import { verifyAdminToken } from './security.ts';

export const createRequireAdminAuth =
  (tokenSecret: string) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    const token = match?.[1] || '';
    if (!token || !verifyAdminToken(token, tokenSecret)) {
      res.status(401).json({ error: 'Authentification administrateur requise.' });
      return;
    }
    next();
  };
