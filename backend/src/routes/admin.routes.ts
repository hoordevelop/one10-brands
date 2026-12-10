import { Router, Request, Response, NextFunction } from 'express';
import { AdminRole, InquiryStatus, QuoteStatus } from '@prisma/client';
import { getAiStatus } from '../lib/ai';
import { writeAuditLog } from '../lib/audit';
import { generateApiKey, hashIp } from '../lib/crypto';
import { prisma } from '../lib/prisma';
import { getClientIp, requireAdmin, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createApiKeySchema } from '../schemas/auth.schema';

const router = Router();

router.use(requireAdmin);

/**
 * GET /api/admin/overview
 * Real-time database metrics for the Admin Dashboard.
 */
router.get('/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [
      totalInquiries,
      newInquiries,
      totalQuotes,
      newQuotes,
      activeServices,
      totalServices,
      publishedPortfolio,
      publishedFaqs,
      haiderSessions,
      haiderLeads,
      recentInquiries,
      recentQuotes,
    ] = await Promise.all([
      prisma.inquiry.count(),
      prisma.inquiry.count({ where: { status: InquiryStatus.NEW } }),
      prisma.quoteRequest.count(),
      prisma.quoteRequest.count({ where: { status: QuoteStatus.NEW } }),
      prisma.service.count({ where: { isActive: true } }),
      prisma.service.count(),
      prisma.portfolioItem.count({ where: { isPublished: true } }),
      prisma.faq.count({ where: { isPublished: true } }),
      prisma.aiChatSession.count(),
      prisma.inquiry.count({ where: { source: 'HAIDER_AI' } }),
      prisma.inquiry.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          fullName: true,
          businessName: true,
          serviceSlug: true,
          status: true,
          source: true,
          createdAt: true,
        },
      }),
      prisma.quoteRequest.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          referenceCode: true,
          fullName: true,
          businessName: true,
          serviceSlugs: true,
          status: true,
          quotedAmount: true,
          currency: true,
          createdAt: true,
        },
      }),
    ]);

    res.json({
      ok: true,
      metrics: {
        inquiries: { total: totalInquiries, new: newInquiries },
        quotes: { total: totalQuotes, new: newQuotes },
        services: { active: activeServices, total: totalServices },
        portfolio: { published: publishedPortfolio },
        faqs: { published: publishedFaqs },
        haider: { sessions: haiderSessions, leadsCaptured: haiderLeads },
      },
      ai: getAiStatus(),
      recent: {
        inquiries: recentInquiries,
        quotes: recentQuotes,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * API Keys Management (for HAIDER / Next.js server-to-server integration)
 */
router.get('/api-keys', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const keys = await prisma.apiKey.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        isActive: true,
        lastUsedAt: true,
        expiresAt: true,
        createdAt: true,
      },
    });
    res.json({ ok: true, data: keys });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/api-keys',
  requireRole(AdminRole.SUPER_ADMIN, AdminRole.ADMIN),
  validate(createApiKeySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, scopes, expiresInDays } = req.body as {
        name: string;
        scopes: string[];
        expiresInDays?: number;
      };

      const { rawKey, keyPrefix, keyHash } = generateApiKey();
      const expiresAt = expiresInDays
        ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
        : null;

      const created = await prisma.apiKey.create({
        data: {
          name,
          keyPrefix,
          keyHash,
          scopes,
          expiresAt,
          createdById: req.admin!.id,
        },
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          scopes: true,
          isActive: true,
          expiresAt: true,
          createdAt: true,
        },
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'API_KEY_CREATED',
        resource: 'ApiKey',
        resourceId: created.id,
        metadata: { name: created.name, scopes: created.scopes },
        ipHash: hashIp(getClientIp(req)),
      });

      res.status(201).json({
        ok: true,
        rawKey,
        warning: 'Copy this API key now. It will not be displayed again.',
        data: created,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/api-keys/:id',
  requireRole(AdminRole.SUPER_ADMIN, AdminRole.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await prisma.apiKey.update({
        where: { id: req.params.id },
        data: { isActive: false },
        select: { id: true, name: true, isActive: true },
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'API_KEY_REVOKED',
        resource: 'ApiKey',
        resourceId: updated.id,
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/admin/audit-logs
 */
router.get('/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    res.json({ ok: true, data: logs });
  } catch (err) {
    next(err);
  }
});

export default router;
