import { Router, Request, Response, NextFunction } from 'express';
import { LeadSource, Prisma } from '@prisma/client';
import { writeAuditLog } from '../lib/audit';
import { generateQuoteReference, hashIp } from '../lib/crypto';
import { toCsv } from '../lib/csv';
import { escapeHtml, sendNotificationEmail } from '../lib/email';
import { prisma } from '../lib/prisma';
import { attachOptionalApiKey, getClientIp, requireAdmin } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { submissionRateLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import {
  createQuoteRequestSchema,
  listQuotesQuerySchema,
  updateQuoteRequestSchema,
} from '../schemas/quote.schema';

const router = Router();

/**
 * POST /api/quotes
 * Public endpoint to receive and store customer quote requests.
 */
router.post(
  '/',
  submissionRateLimiter,
  attachOptionalApiKey,
  validate(createQuoteRequestSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as {
        fullName: string;
        businessName: string;
        email: string;
        whatsapp: string;
        websiteUrl?: string;
        serviceSlugs: string[];
        projectScope: string;
        budgetRange?: string;
        timeline?: string;
        additionalNotes?: string;
        website?: string;
        challengeId?: string;
      };

      // Honeypot protection
      if (body.website && body.website.trim().length > 0) {
        res.status(200).json({ ok: true, email: 'not_configured' });
        return;
      }

      // If challengeId is supplied by frontend, atomically verify & consume it
      if (body.challengeId) {
        const consumed = await prisma.formChallenge.updateMany({
          where: {
            id: body.challengeId,
            usedAt: null,
            expiresAt: { gt: new Date() },
          },
          data: { usedAt: new Date() },
        });

        if (consumed.count !== 1) {
          throw new AppError(
            400,
            'Security challenge expired or already used.',
            'CHALLENGE_INVALID',
            { challengeId: 'Challenge expired or already used.' }
          );
        }
      }

      // Validate all requested services exist and are active
      const uniqueSlugs = Array.from(new Set(body.serviceSlugs));
      const matchedServices = await prisma.service.findMany({
        where: { slug: { in: uniqueSlugs }, isActive: true },
        select: { slug: true, title: true },
      });

      if (matchedServices.length !== uniqueSlugs.length) {
        const validSet = new Set(matchedServices.map((s) => s.slug));
        const invalid = uniqueSlugs.filter((s) => !validSet.has(s));
        throw new AppError(
          400,
          `Invalid or inactive service slugs: ${invalid.join(', ')}`,
          'INVALID_SERVICE',
          { serviceSlugs: `Unknown service(s): ${invalid.join(', ')}` }
        );
      }

      const referenceCode = generateQuoteReference();
      const ipHash = hashIp(getClientIp(req));
      const source = req.apiKey ? LeadSource.EXTERNAL_API : LeadSource.WEBSITE_QUOTE;

      const quote = await prisma.quoteRequest.create({
        data: {
          referenceCode,
          fullName: body.fullName,
          businessName: body.businessName,
          email: body.email.toLowerCase(),
          whatsapp: body.whatsapp,
          websiteUrl: body.websiteUrl ?? null,
          serviceSlugs: uniqueSlugs,
          projectScope: body.projectScope,
          budgetRange: body.budgetRange ?? null,
          timeline: body.timeline ?? null,
          additionalNotes: body.additionalNotes ?? null,
          source,
          ipHash,
        },
      });

      const serviceTitles = matchedServices.map((s) => s.title).join(', ');
      const emailStatus = await sendNotificationEmail({
        subject: `[One10 Quote ${referenceCode}] ${body.businessName} — ${serviceTitles}`,
        replyTo: body.email,
        html: `
          <h2>New Quote Request (${escapeHtml(referenceCode)})</h2>
          <p><strong>Name:</strong> ${escapeHtml(body.fullName)}</p>
          <p><strong>Business:</strong> ${escapeHtml(body.businessName)}</p>
          <p><strong>Email:</strong> ${escapeHtml(body.email)}</p>
          <p><strong>WhatsApp:</strong> ${escapeHtml(body.whatsapp)}</p>
          <p><strong>Services:</strong> ${escapeHtml(serviceTitles)}</p>
          <p><strong>Budget Range:</strong> ${escapeHtml(body.budgetRange || 'Not specified')}</p>
          <p><strong>Timeline:</strong> ${escapeHtml(body.timeline || 'Not specified')}</p>
          <p><strong>Scope:</strong><br/>${escapeHtml(body.projectScope).replace(/\n/g, '<br/>')}</p>
        `,
      });

      if (emailStatus !== 'not_configured') {
        await prisma.quoteRequest.update({
          where: { id: quote.id },
          data: { emailStatus },
        });
      }

      res.status(201).json({
        ok: true,
        id: quote.id,
        referenceCode: quote.referenceCode,
        email: emailStatus,
        quote: {
          id: quote.id,
          referenceCode: quote.referenceCode,
          serviceSlugs: quote.serviceSlugs,
          status: quote.status,
          createdAt: quote.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Admin Quote Management Endpoints
 */
router.get(
  '/',
  requireAdmin,
  validate(listQuotesQuerySchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit, status, source, search } = req.query as unknown as {
        page: number;
        limit: number;
        status?: Prisma.EnumQuoteStatusFilter['equals'];
        source?: Prisma.EnumLeadSourceFilter['equals'];
        search?: string;
      };

      const where: Prisma.QuoteRequestWhereInput = {
        ...(status ? { status } : {}),
        ...(source ? { source } : {}),
        ...(search
          ? {
              OR: [
                { referenceCode: { contains: search, mode: 'insensitive' } },
                { fullName: { contains: search, mode: 'insensitive' } },
                { businessName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { projectScope: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };

      const [total, items] = await Promise.all([
        prisma.quoteRequest.count({ where }),
        prisma.quoteRequest.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      res.json({
        ok: true,
        data: items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/export.csv',
  requireAdmin,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await prisma.quoteRequest.findMany({ orderBy: { createdAt: 'desc' } });
      const csv = toCsv(
        [
          'Reference Code',
          'Created At',
          'Full Name',
          'Business Name',
          'Email',
          'WhatsApp',
          'Website URL',
          'Services',
          'Budget Range',
          'Timeline',
          'Status',
          'Quoted Amount',
          'Currency',
          'Source',
          'Project Scope',
          'Internal Notes',
        ],
        items.map((q) => [
          q.referenceCode,
          q.createdAt.toISOString(),
          q.fullName,
          q.businessName,
          q.email,
          q.whatsapp,
          q.websiteUrl ?? '',
          q.serviceSlugs.join('; '),
          q.budgetRange ?? '',
          q.timeline ?? '',
          q.status,
          q.quotedAmount ? String(q.quotedAmount) : '',
          q.currency,
          q.source,
          q.projectScope,
          q.internalNotes ?? '',
        ])
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="one10-quotes.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const quote = await prisma.quoteRequest.findFirst({
      where: {
        OR: [{ id: req.params.id }, { referenceCode: req.params.id }],
      },
    });
    if (!quote) {
      throw new AppError(404, 'Quote request not found.', 'NOT_FOUND');
    }
    res.json({ ok: true, data: quote });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id',
  requireAdmin,
  validate(updateQuoteRequestSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await prisma.quoteRequest.update({
        where: { id: req.params.id },
        data: req.body,
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'QUOTE_UPDATED',
        resource: 'QuoteRequest',
        resourceId: updated.id,
        metadata: req.body,
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await prisma.quoteRequest.delete({ where: { id: req.params.id } });

    await writeAuditLog({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      action: 'QUOTE_DELETED',
      resource: 'QuoteRequest',
      resourceId: deleted.id,
      metadata: { referenceCode: deleted.referenceCode, businessName: deleted.businessName },
      ipHash: hashIp(getClientIp(req)),
    });

    res.json({ ok: true, deletedId: deleted.id });
  } catch (err) {
    next(err);
  }
});

export default router;
