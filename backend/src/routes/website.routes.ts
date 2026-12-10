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
  createTestimonialSchema,
  updatePageSchema,
  updateTestimonialSchema,
  updateWebsiteControlsSchema,
  upsertPageSchema,
} from '../schemas/website.schema';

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

function mergeObjects(
  base: Record<string, unknown>,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (
      v !== null &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      typeof result[k] === 'object' &&
      result[k] !== null &&
      !Array.isArray(result[k])
    ) {
      result[k] = mergeObjects(
        result[k] as Record<string, unknown>,
        v as Record<string, unknown>
      );
    } else {
      result[k] = v;
    }
  }
  return result;
}

/**
 * GET /api/website/bootstrap
 * Single-call payload powering the ENTIRE tackle.fit public website dynamically.
 */
router.get('/website/bootstrap', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [settings, services, portfolio, testimonials, homeFaqs, pages] = await Promise.all([
      prisma.siteSetting.findMany(),
      prisma.service.findMany({
        where: { isActive: true },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.portfolioItem.findMany({
        where: { isPublished: true },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
      }),
      prisma.testimonial.findMany({
        where: { isPublished: true },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
      }),
      prisma.faq.findMany({
        where: { isPublished: true, showOnHome: true },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.pageContent.findMany({
        where: { isPublished: true },
        orderBy: { slug: 'asc' },
        select: {
          slug: true,
          title: true,
          metaTitle: true,
          metaDescription: true,
          updatedAt: true,
        },
      }),
    ]);

    const settingsMap: Record<string, unknown> = {};
    for (const s of settings) {
      settingsMap[s.key] = s.value;
    }

    res.setHeader('Cache-Control', 'public, max-age=30');
    res.json({
      ok: true,
      generatedAt: new Date().toISOString(),
      brand: settingsMap.brand ?? null,
      contact: settingsMap.contact ?? null,
      controls: settingsMap.website_controls ?? null,
      process: settingsMap.process ?? [],
      whyOne10: settingsMap.why_one10 ?? [],
      services,
      featuredServices: services.filter((s) => s.isFeatured),
      portfolio,
      testimonials,
      homeFaqs,
      pages,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/website/controls
 */
router.get('/website/controls', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [controlsSetting, contactSetting] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: 'website_controls' } }),
      prisma.siteSetting.findUnique({ where: { key: 'contact' } }),
    ]);

    res.json({
      ok: true,
      controls: controlsSetting?.value ?? {},
      contact: contactSetting?.value ?? {},
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/website/controls (Admin)
 * Clean structured update for Hero, Maintenance Mode, Announcement Bar, Section Toggles,
 * SEO, Analytics IDs, and Public Contact / Social Links.
 */
router.patch(
  '/website/controls',
  requireAdmin,
  validate(updateWebsiteControlsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { contact, ...controlPatch } = req.body as Record<string, unknown>;

      const existingControls = await prisma.siteSetting.findUnique({
        where: { key: 'website_controls' },
      });
      const mergedControls = mergeObjects(
        ((existingControls?.value as Record<string, unknown>) ?? {}),
        controlPatch
      );

      await prisma.siteSetting.upsert({
        where: { key: 'website_controls' },
        create: {
          key: 'website_controls',
          group: 'controls',
          description: 'Global website toggles, hero, announcement bar, SEO, and analytics',
          value: mergedControls as Prisma.InputJsonValue,
        },
        update: {
          value: mergedControls as Prisma.InputJsonValue,
        },
      });

      let mergedContact: Record<string, unknown> | undefined;
      if (contact && typeof contact === 'object') {
        const existingContact = await prisma.siteSetting.findUnique({
          where: { key: 'contact' },
        });
        mergedContact = mergeObjects(
          ((existingContact?.value as Record<string, unknown>) ?? {}),
          contact as Record<string, unknown>
        );
        const social = (mergedContact.socialLinks as Record<string, string> | undefined) ?? {};
        mergedContact.socialProfilesConnected = Object.values(social).some(
          (v) => typeof v === 'string' && v.trim().length > 0
        );

        await prisma.siteSetting.upsert({
          where: { key: 'contact' },
          create: {
            key: 'contact',
            group: 'contact',
            description: 'Public contact channels',
            value: mergedContact as Prisma.InputJsonValue,
          },
          update: {
            value: mergedContact as Prisma.InputJsonValue,
          },
        });
      }

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'WEBSITE_CONTROLS_UPDATED',
        resource: 'SiteSetting',
        resourceId: 'website_controls',
        metadata: { updatedSections: Object.keys(req.body) },
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({
        ok: true,
        controls: mergedControls,
        ...(mergedContact ? { contact: mergedContact } : {}),
      });
    } catch (err) {
      next(err);
    }
  }
);

/* ==================== DYNAMIC PAGES & LEGAL CMS ==================== */

router.get('/pages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const includeUnpublished =
      req.query.includeUnpublished === 'true' && isValidAdminHeader(req);

    const pages = await prisma.pageContent.findMany({
      where: includeUnpublished ? undefined : { isPublished: true },
      orderBy: { slug: 'asc' },
    });

    res.json({ ok: true, count: pages.length, data: pages });
  } catch (err) {
    next(err);
  }
});

router.get('/pages/:slugOrId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const isAdmin = isValidAdminHeader(req);
    const page = await prisma.pageContent.findFirst({
      where: {
        OR: [{ slug: req.params.slugOrId }, { id: req.params.slugOrId }],
        ...(isAdmin ? {} : { isPublished: true }),
      },
    });
    if (!page) {
      throw new AppError(404, 'Page not found.', 'NOT_FOUND');
    }
    res.json({ ok: true, data: page });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/pages',
  requireAdmin,
  validate(upsertPageSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.pageContent.create({ data: req.body });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'PAGE_CREATED',
        resource: 'PageContent',
        resourceId: created.id,
        metadata: { slug: created.slug },
        ipHash: hashIp(getClientIp(req)),
      });

      res.status(201).json({ ok: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/pages/:slugOrId',
  requireAdmin,
  validate(updatePageSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.pageContent.findFirst({
        where: { OR: [{ id: req.params.slugOrId }, { slug: req.params.slugOrId }] },
      });
      if (!existing) {
        throw new AppError(404, 'Page not found.', 'NOT_FOUND');
      }

      const updated = await prisma.pageContent.update({
        where: { id: existing.id },
        data: req.body,
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'PAGE_UPDATED',
        resource: 'PageContent',
        resourceId: updated.id,
        metadata: { slug: updated.slug },
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/pages/:slugOrId',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.pageContent.findFirst({
        where: { OR: [{ id: req.params.slugOrId }, { slug: req.params.slugOrId }] },
      });
      if (!existing) {
        throw new AppError(404, 'Page not found.', 'NOT_FOUND');
      }

      await prisma.pageContent.delete({ where: { id: existing.id } });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'PAGE_DELETED',
        resource: 'PageContent',
        resourceId: existing.id,
        metadata: { slug: existing.slug },
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, deletedId: existing.id, slug: existing.slug });
    } catch (err) {
      next(err);
    }
  }
);

/* ==================== TESTIMONIALS ==================== */

router.get('/testimonials', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const includeUnpublished =
      req.query.includeUnpublished === 'true' && isValidAdminHeader(req);
    const featuredOnly = req.query.featured === 'true';

    const items = await prisma.testimonial.findMany({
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

router.post(
  '/testimonials',
  requireAdmin,
  validate(createTestimonialSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.testimonial.create({ data: req.body });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'TESTIMONIAL_CREATED',
        resource: 'Testimonial',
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
  '/testimonials/:id',
  requireAdmin,
  validate(updateTestimonialSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await prisma.testimonial.update({
        where: { id: req.params.id },
        data: req.body,
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'TESTIMONIAL_UPDATED',
        resource: 'Testimonial',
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
  '/testimonials/:id',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await prisma.testimonial.delete({ where: { id: req.params.id } });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'TESTIMONIAL_DELETED',
        resource: 'Testimonial',
        resourceId: deleted.id,
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, deletedId: deleted.id });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
