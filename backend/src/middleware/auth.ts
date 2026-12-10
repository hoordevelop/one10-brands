import { NextFunction, Request, Response } from 'express';
import { AdminRole } from '@prisma/client';
import { getEnv } from '../config/env';
import { sha256, timingSafeEqualStr } from '../lib/crypto';
import { verifyAccessToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { AppError } from './errorHandler';

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
}

export interface AuthenticatedApiKey {
  id: string;
  name: string;
  scopes: string[];
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
      apiKey?: AuthenticatedApiKey;
    }
  }
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || '';
}

export async function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Missing access token.', 'UNAUTHORIZED');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError(401, 'Invalid or expired access token.', 'TOKEN_INVALID');
    }

    const user = await prisma.adminUser.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, role: true, isActive: true },
    });

    if (!user || !user.isActive) {
      throw new AppError(401, 'Admin account is inactive or no longer exists.', 'UNAUTHORIZED');
    }

    req.admin = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: AdminRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.admin) {
      next(new AppError(401, 'Authentication required.', 'UNAUTHORIZED'));
      return;
    }
    if (!roles.includes(req.admin.role)) {
      next(new AppError(403, 'Insufficient permissions for this action.', 'FORBIDDEN'));
      return;
    }
    next();
  };
}

export async function attachOptionalApiKey(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawKey = req.headers['x-api-key'];
    if (typeof rawKey !== 'string' || !rawKey.trim()) {
      next();
      return;
    }

    const trimmed = rawKey.trim();
    const env = getEnv();
    if (env.HAIDER_SERVICE_KEY && timingSafeEqualStr(trimmed, env.HAIDER_SERVICE_KEY)) {
      req.apiKey = {
        id: 'env-haider-service-key',
        name: 'HAIDER Service Key (ENV)',
        scopes: ['haider:read', 'haider:write', 'public:read'],
      };
      next();
      return;
    }

    const keyHash = sha256(trimmed);
    const record = await prisma.apiKey.findUnique({
      where: { keyHash },
      select: { id: true, name: true, scopes: true, isActive: true, expiresAt: true },
    });

    if (!record || !record.isActive) {
      throw new AppError(401, 'Invalid or revoked API key.', 'INVALID_API_KEY');
    }

    if (record.expiresAt && record.expiresAt < new Date()) {
      throw new AppError(401, 'API key has expired.', 'API_KEY_EXPIRED');
    }

    req.apiKey = {
      id: record.id,
      name: record.name,
      scopes: record.scopes,
    };

    // Update lastUsedAt asynchronously without blocking the response
    void prisma.apiKey
      .update({ where: { id: record.id }, data: { lastUsedAt: new Date() } })
      .catch(() => {});

    next();
  } catch (err) {
    next(err);
  }
}

export function requireApiKeyScope(requiredScope: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    await attachOptionalApiKey(req, res, (err) => {
      if (err) {
        next(err);
        return;
      }
      if (!req.apiKey) {
        next(new AppError(401, 'Valid X-API-Key header is required.', 'API_KEY_REQUIRED'));
        return;
      }
      if (!req.apiKey.scopes.includes(requiredScope) && !req.apiKey.scopes.includes('*')) {
        next(new AppError(403, `API key missing required scope: ${requiredScope}`, 'FORBIDDEN'));
        return;
      }
      next();
    });
  };
}
