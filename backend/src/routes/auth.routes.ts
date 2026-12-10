import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { AdminRole } from '@prisma/client';
import { getEnv } from '../config/env';
import { writeAuditLog } from '../lib/audit';
import { generateOpaqueToken, hashIp, sha256 } from '../lib/crypto';
import { signAccessToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { getClientIp, requireAdmin, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { authRateLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import {
  changePasswordSchema,
  createAdminUserSchema,
  loginSchema,
  refreshSchema,
} from '../schemas/auth.schema';

const router = Router();
const REFRESH_COOKIE_NAME = 'one10_refresh_token';

function setRefreshCookie(res: Response, token: string, days: number): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: days * 24 * 60 * 60 * 1000,
  });
}

router.post(
  '/login',
  authRateLimiter,
  validate(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body as { email: string; password: string };
      const normalizedEmail = email.toLowerCase();
      const ipHash = hashIp(getClientIp(req));

      const user = await prisma.adminUser.findUnique({
        where: { email: normalizedEmail },
      });

      if (!user || !user.isActive) {
        throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
      }

      const validPassword = await bcrypt.compare(password, user.passwordHash);
      if (!validPassword) {
        throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
      }

      const env = getEnv();
      const rawRefreshToken = generateOpaqueToken(48);
      const tokenHash = sha256(rawRefreshToken);
      const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

      await prisma.$transaction([
        prisma.refreshToken.create({
          data: {
            tokenHash,
            userId: user.id,
            userAgent: req.headers['user-agent']?.slice(0, 300) ?? null,
            ipHash,
            expiresAt,
          },
        }),
        prisma.adminUser.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        }),
      ]);

      const accessToken = signAccessToken(user);
      setRefreshCookie(res, rawRefreshToken, env.JWT_REFRESH_EXPIRES_DAYS);

      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'AUTH_LOGIN',
        resource: 'AdminUser',
        resourceId: user.id,
        ipHash,
      });

      res.json({
        ok: true,
        accessToken,
        refreshToken: rawRefreshToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          lastLoginAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/refresh',
  authRateLimiter,
  validate(refreshSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawToken: string | undefined =
        req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];

      if (!rawToken) {
        throw new AppError(401, 'Refresh token is missing.', 'REFRESH_TOKEN_MISSING');
      }

      const tokenHash = sha256(rawToken);
      const existing = await prisma.refreshToken.findUnique({
        where: { tokenHash },
        include: { user: true },
      });

      if (!existing || existing.revokedAt || existing.expiresAt < new Date()) {
        throw new AppError(401, 'Refresh token is invalid or expired.', 'REFRESH_TOKEN_INVALID');
      }

      if (!existing.user.isActive) {
        throw new AppError(401, 'Admin account is inactive.', 'UNAUTHORIZED');
      }

      const env = getEnv();
      const nextRawToken = generateOpaqueToken(48);
      const nextTokenHash = sha256(nextRawToken);
      const nextExpiresAt = new Date(
        Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000
      );

      await prisma.$transaction([
        prisma.refreshToken.update({
          where: { id: existing.id },
          data: { revokedAt: new Date() },
        }),
        prisma.refreshToken.create({
          data: {
            tokenHash: nextTokenHash,
            userId: existing.user.id,
            userAgent: req.headers['user-agent']?.slice(0, 300) ?? null,
            ipHash: hashIp(getClientIp(req)),
            expiresAt: nextExpiresAt,
          },
        }),
      ]);

      const accessToken = signAccessToken(existing.user);
      setRefreshCookie(res, nextRawToken, env.JWT_REFRESH_EXPIRES_DAYS);

      res.json({
        ok: true,
        accessToken,
        refreshToken: nextRawToken,
        user: {
          id: existing.user.id,
          email: existing.user.email,
          name: existing.user.name,
          role: existing.user.role,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawToken: string | undefined =
      req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];

    if (rawToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: sha256(rawToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    res.json({ ok: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.adminUser.findUnique({
      where: { id: req.admin!.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    res.json({ ok: true, user });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/change-password',
  requireAdmin,
  validate(changePasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { currentPassword, newPassword } = req.body as {
        currentPassword: string;
        newPassword: string;
      };

      const user = await prisma.adminUser.findUnique({ where: { id: req.admin!.id } });
      if (!user) {
        throw new AppError(404, 'Admin user not found.', 'NOT_FOUND');
      }

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        throw new AppError(400, 'Current password is incorrect.', 'INVALID_PASSWORD', {
          currentPassword: 'Current password is incorrect.',
        });
      }

      const newHash = await bcrypt.hash(newPassword, 12);
      await prisma.$transaction([
        prisma.adminUser.update({
          where: { id: user.id },
          data: { passwordHash: newHash },
        }),
        prisma.refreshToken.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);

      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'AUTH_PASSWORD_CHANGED',
        resource: 'AdminUser',
        resourceId: user.id,
        ipHash: hashIp(getClientIp(req)),
      });

      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
      res.json({ ok: true, message: 'Password updated. Please sign in again.' });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/users',
  requireAdmin,
  requireRole(AdminRole.SUPER_ADMIN),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const users = await prisma.adminUser.findMany({
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
        },
      });
      res.json({ ok: true, users });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/users',
  requireAdmin,
  requireRole(AdminRole.SUPER_ADMIN),
  validate(createAdminUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, name, password, role } = req.body as {
        email: string;
        name: string;
        password: string;
        role: AdminRole;
      };
      const passwordHash = await bcrypt.hash(password, 12);
      const created = await prisma.adminUser.create({
        data: {
          email: email.toLowerCase(),
          name,
          passwordHash,
          role,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'ADMIN_USER_CREATED',
        resource: 'AdminUser',
        resourceId: created.id,
        metadata: { email: created.email, role: created.role },
        ipHash: hashIp(getClientIp(req)),
      });

      res.status(201).json({ ok: true, user: created });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
