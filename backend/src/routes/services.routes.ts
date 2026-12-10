import { Router, Request, Response, NextFunction } from 'express';
import { writeAuditLog } from '../lib/audit';
import { hashIp } from '../lib/crypto';
import { verifyAccessToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { getClientIp, requireAdmin } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validate } from '../middleware/validate';
import { createServiceSchema, updateServiceSchema } from '../schemas/service.schema';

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

/**
 * GET /api/services
 * Public list of active services (ordered by displayOrder).
 * Admins passing ?includeInactive=true receive all services.
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const includeInactive =
      req.query.includeInactive === 'true' && isValidAdminHeader(req);
    const featuredOnly = req.query.featured === 'true';

    const services = await prisma.service.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true }),
        ...(featuredOnly ? { isFeatured: true } : {}),
      },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });

    res.json({ ok: true, count: services.length, data: services });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/services/:slugOrId
 * Public single service detail with resolved related services.
 */
router.get('/:slugOrId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slugOrId } = req.params;
    const isAdmin = isValidAdminHeader(req);

    const service = await prisma.service.findFirst({
      where: {
        OR: [{ slug: slugOrId }, { id: slugOrId }],
        ...(isAdmin ? {} : { isActive: true }),
      },
    });

    if (!service) {
      throw new AppError(404, 'Service not found.', 'NOT_FOUND');
    }

    const relatedServices =
      service.relatedSlugs.length > 0
        ? await prisma.service.findMany({
            where: { slug: { in: service.relatedSlugs }, isActive: true },
            select: { slug: true, displayOrder: true, title: true, subtitle: true },
            orderBy: { displayOrder: 'asc' },
          })
        : [];

    res.json({ ok: true, data: { ...service, relatedServices } });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/services (Admin)
 */
router.post(
  '/',
  requireAdmin,
  validate(createServiceSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.service.create({ data: req.body });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'SERVICE_CREATED',
        resource: 'Service',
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

/**
 * PATCH /api/services/:idOrSlug (Admin)
 */
router.patch(
  '/:idOrSlug',
  requireAdmin,
  validate(updateServiceSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.service.findFirst({
        where: { OR: [{ id: req.params.idOrSlug }, { slug: req.params.idOrSlug }] },
      });
      if (!existing) {
        throw new AppError(404, 'Service not found.', 'NOT_FOUND');
      }

      const updated = await prisma.service.update({
        where: { id: existing.id },
        data: req.body,
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'SERVICE_UPDATED',
        resource: 'Service',
        resourceId: updated.id,
        metadata: { slug: updated.slug, changes: Object.keys(req.body) },
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/services/:idOrSlug (Admin)
 */
router.delete(
  '/:idOrSlug',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.service.findFirst({
        where: { OR: [{ id: req.params.idOrSlug }, { slug: req.params.idOrSlug }] },
      });
      if (!existing) {
        throw new AppError(404, 'Service not found.', 'NOT_FOUND');
      }

      await prisma.service.delete({ where: { id: existing.id } });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'SERVICE_DELETED',
        resource: 'Service',
        resourceId: existing.id,
        metadata: { slug: existing.slug, title: existing.title },
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, deletedId: existing.id, slug: existing.slug });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
