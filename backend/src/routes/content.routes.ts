import { Router, Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { writeAuditLog } from '../lib/audit';
import { hashIp } from '../lib/crypto';
import { verifyAccessToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { getClientIp, requireAdmin } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validate } from '../middleware/validate';
import {
  createFaqSchema,
  createPortfolioSchema,
  updateFaqSchema,
  updatePortfolioSchema,
  upsertSiteSettingSchema,
} from '../schemas/content.schema';

const router = Router();

function isValidAdminHeader(req: Request): boolean {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return false;
  try {
    verifyAccessToken(auth.slice(7).trim());
    return true;
  } catch {
    return false;
  }
}

/* ==================== FAQs ==================== */

router.get('/faqs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const includeUnpublished =
      req.query.includeUnpublished === 'true' && isValidAdminHeader(req);
    const homeOnly = req.query.homeOnly === 'true';
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;

    const faqs = await prisma.faq.findMany({
      where: {
        ...(includeUnpublished ? {} : { isPublished: true }),
        ...(homeOnly ? { showOnHome: true } : {}),
        ...(category ? { category } : {}),
      },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });

    res.json({ ok: true, count: faqs.length, data: faqs });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/faqs',
  requireAdmin,
  validate(createFaqSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.faq.create({ data: req.body });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'FAQ_CREATED',
        resource: 'Faq',
        resourceId: created.id,
        ipHash: hashIp(getClientIp(req)),
      });

      res.status(201).json({ ok: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/faqs/:id',
  requireAdmin,
  validate(updateFaqSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await prisma.faq.update({
        where: { id: req.params.id },
        data: req.body,
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'FAQ_UPDATED',
        resource: 'Faq',
        resourceId: updated.id,
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/faqs/:id', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await prisma.faq.delete({ where: { id: req.params.id } });

    await writeAuditLog({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      action: 'FAQ_DELETED',
      resource: 'Faq',
      resourceId: deleted.id,
      ipHash: hashIp(getClientIp(req)),
    });

    res.json({ ok: true, deletedId: deleted.id });
  } catch (err) {
    next(err);
  }
});

/* ==================== PORTFOLIO / OUR WORK ==================== */

router.get('/portfolio', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const includeUnpublished =
      req.query.includeUnpublished === 'true' && isValidAdminHeader(req);
    const featuredOnly = req.query.featured === 'true';

    const items = await prisma.portfolioItem.findMany({
      where: {
        ...(includeUnpublished ? {} : { isPublished: true }),
        ...(featuredOnly ? { isFeatured: true } : {}),
      },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
    });

    res.json({ ok: true, count: items.length, data: items });
  } catch (err) {
    next(err);
  }
});

router.get('/portfolio/:slugOrId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const isAdmin = isValidAdminHeader(req);
    const item = await prisma.portfolioItem.findFirst({
      where: {
        OR: [{ slug: req.params.slugOrId }, { id: req.params.slugOrId }],
        ...(isAdmin ? {} : { isPublished: true }),
      },
    });
    if (!item) {
      throw new AppError(404, 'Portfolio project not found.', 'NOT_FOUND');
    }
    res.json({ ok: true, data: item });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/portfolio',
  requireAdmin,
  validate(createPortfolioSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.portfolioItem.create({ data: req.body });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'PORTFOLIO_CREATED',
        resource: 'PortfolioItem',
        resourceId: created.id,
        metadata: { slug: created.slug, title: created.title },
        ipHash: hashIp(getClientIp(req)),
      });

      res.status(201).json({ ok: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/portfolio/:id',
  requireAdmin,
  validate(updatePortfolioSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await prisma.portfolioItem.update({
        where: { id: req.params.id },
        data: req.body,
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'PORTFOLIO_UPDATED',
        resource: 'PortfolioItem',
        resourceId: updated.id,
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/portfolio/:id',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await prisma.portfolioItem.delete({ where: { id: req.params.id } });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'PORTFOLIO_DELETED',
        resource: 'PortfolioItem',
        resourceId: deleted.id,
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, deletedId: deleted.id });
    } catch (err) {
      next(err);
    }
  }
);

/* ==================== SITE SETTINGS ==================== */

router.get('/site-settings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const group = typeof req.query.group === 'string' ? req.query.group : undefined;
    const settings = await prisma.siteSetting.findMany({
      where: group ? { group } : undefined,
      orderBy: { key: 'asc' },
    });

    const map: Record<string, unknown> = {};
    for (const s of settings) {
      map[s.key] = s.value;
    }

    res.json({ ok: true, data: map, items: settings });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/site-settings/:key',
  requireAdmin,
  validate(upsertSiteSettingSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = req.params.key.trim().toLowerCase();
      if (!/^[a-z0-9_-]{2,64}$/.test(key)) {
        throw new AppError(400, 'Invalid setting key format.', 'INVALID_KEY');
      }

      const { value, group, description } = req.body as {
        value: Prisma.InputJsonValue;
        group?: string;
        description?: string;
      };

      const saved = await prisma.siteSetting.upsert({
        where: { key },
        create: {
          key,
          value,
          group: group ?? 'general',
          description: description ?? null,
        },
        update: {
          value,
          ...(group !== undefined ? { group } : {}),
          ...(description !== undefined ? { description } : {}),
        },
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'SITE_SETTING_SAVED',
        resource: 'SiteSetting',
        resourceId: saved.key,
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, data: saved });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
