import type { Request, Response, NextFunction } from 'express';
import { loadConfig } from '../config.js';

export function requireCronAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length)
    : undefined;

  if (!token) {
    res.status(401).json({ error: 'Missing Authorization header' });
    return;
  }

  try {
    const { cronSecret } = loadConfig();
    if (token !== cronSecret) {
      res.status(403).json({ error: 'Invalid credentials' });
      return;
    }
  } catch {
    res.status(500).json({ error: 'Server configuration error' });
    return;
  }

  next();
}
