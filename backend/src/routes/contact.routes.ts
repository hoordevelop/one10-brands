import { Router, Request, Response, NextFunction } from 'express';
import { LeadSource, Prisma } from '@prisma/client';
import { writeAuditLog } from '../lib/audit';
import { hashIp } from '../lib/crypto';
import { toCsv } from '../lib/csv';
import { escapeHtml, sendNotificationEmail } from '../lib/email';
import { prisma } from '../lib/prisma';
import { attachOptionalApiKey, getClientIp, requireAdmin } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { submissionRateLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import {
  contactChallengeSchema,
  createContactInquirySchema,
  listInquiriesQuerySchema,
  updateInquirySchema,
} from '../schemas/contact.schema';

const router = Router();

/**
 * POST /api/contact/challenge
 * Exact contract expected by https://tackle.fit/contact on form mount.
 */
router.post(
  '/challenge',
  submissionRateLimiter,
  validate(contactChallengeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const purpose = (req.body as { purpose: string }).purpose || 'contact';
      const ipHash = hashIp(getClientIp(req));
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

      // Opportunistically clean up expired challenges
      void prisma.formChallenge
        .deleteMany({ where: { expiresAt: { lt: new Date() } } })
        .catch(() => {});

      const challenge = await prisma.formChallenge.create({
        data: { purpose, ipHash, expiresAt },
      });

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        challengeId: challenge.id,
        expiresAt: challenge.expiresAt.toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/contact
 * Exact contract expected by https://tackle.fit/contact form submission.
 */
router.post(
  '/',
  submissionRateLimiter,
  attachOptionalApiKey,
  validate(createContactInquirySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as {
        fullName: string;
        businessName: string;
        email: string;
        whatsapp: string;
        service: string;
        budget?: string;
        description: string;
        website?: string;
        challengeId?: string;
      };

      // Honeypot check: bots fill the hidden "website" input
      if (body.website && body.website.trim().length > 0) {
        res.status(200).json({ ok: true, email: 'not_configured' });
        return;
      }

      const isTrustedApiKey = Boolean(
        req.apiKey &&
          (req.apiKey.scopes.includes('haider:write') || req.apiKey.scopes.includes('*'))
      );

      // Public browser submissions require a valid one-time challengeId
      if (!isTrustedApiKey) {
        if (!body.challengeId) {
          throw new AppError(
            400,
            'Security challenge token is missing. Please refresh the form and try again.',
            'CHALLENGE_REQUIRED',
            { challengeId: 'Please refresh the page and submit again.' }
          );
        }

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
            'Security challenge expired or already used. Please refresh and try again.',
            'CHALLENGE_INVALID',
            { challengeId: 'Challenge expired or already used.' }
          );
        }
      }

      // Verify service slug against active services in database
      const matchedService = await prisma.service.findFirst({
        where: { slug: body.service, isActive: true },
        select: { slug: true, title: true },
      });

      if (!matchedService) {
        throw new AppError(
          400,
          'The selected service is not recognized. Please select a valid service.',
          'INVALID_SERVICE',
          { service: 'Please select a valid active service.' }
        );
      }

      const ipHash = hashIp(getClientIp(req));
      const inquiry = await prisma.inquiry.create({
        data: {
          fullName: body.fullName,
          businessName: body.businessName,
          email: body.email.toLowerCase(),
          whatsapp: body.whatsapp,
          serviceSlug: matchedService.slug,
          budget: body.budget ?? null,
          description: body.description,
          source: isTrustedApiKey ? LeadSource.EXTERNAL_API : LeadSource.WEBSITE_CONTACT,
          ipHash,
          userAgent: req.headers['user-agent']?.slice(0, 300) ?? null,
        },
      });

      const emailStatus = await sendNotificationEmail({
        subject: `[One10 Inquiry] ${matchedService.title} — ${body.businessName}`,
        replyTo: body.email,
        html: `
          <h2>New Contact Inquiry (${escapeHtml(matchedService.title)})</h2>
          <p><strong>Name:</strong> ${escapeHtml(body.fullName)}</p>
          <p><strong>Business:</strong> ${escapeHtml(body.businessName)}</p>
          <p><strong>Email:</strong> ${escapeHtml(body.email)}</p>
          <p><strong>WhatsApp:</strong> ${escapeHtml(body.whatsapp)}</p>
          <p><strong>Budget:</strong> ${escapeHtml(body.budget || 'Not specified')}</p>
          <p><strong>Description:</strong><br/>${escapeHtml(body.description).replace(/\n/g, '<br/>')}</p>
        `,
      });

      if (emailStatus !== 'not_configured') {
        await prisma.inquiry.update({
          where: { id: inquiry.id },
          data: { emailStatus },
        });
      }

      res.status(201).json({
        ok: true,
        id: inquiry.id,
        email: emailStatus,
        inquiry: {
          id: inquiry.id,
          fullName: inquiry.fullName,
          businessName: inquiry.businessName,
          service: inquiry.serviceSlug,
          status: inquiry.status,
          createdAt: inquiry.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Admin Inquiry Management Endpoints
 */
router.get(
  '/inquiries',
  requireAdmin,
  validate(listInquiriesQuerySchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit, status, source, service, search } = req.query as unknown as {
        page: number;
        limit: number;
        status?: Prisma.EnumInquiryStatusFilter['equals'];
        source?: Prisma.EnumLeadSourceFilter['equals'];
        service?: string;
        search?: string;
      };

      const where: Prisma.InquiryWhereInput = {
        ...(status ? { status } : {}),
        ...(source ? { source } : {}),
        ...(service ? { serviceSlug: service } : {}),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { businessName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { whatsapp: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };

      const [total, items] = await Promise.all([
        prisma.inquiry.count({ where }),
        prisma.inquiry.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          include: {
            assignedTo: { select: { id: true, name: true, email: true } },
          },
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
  '/inquiries/export.csv',
  requireAdmin,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await prisma.inquiry.findMany({ orderBy: { createdAt: 'desc' } });
      const csv = toCsv(
        [
          'ID',
          'Created At',
          'Full Name',
          'Business Name',
          'Email',
          'WhatsApp',
          'Service',
          'Budget',
          'Status',
          'Priority',
          'Source',
          'Description',
          'Internal Notes',
        ],
        items.map((i) => [
          i.id,
          i.createdAt.toISOString(),
          i.fullName,
          i.businessName,
          i.email,
          i.whatsapp,
          i.serviceSlug,
          i.budget ?? '',
          i.status,
          i.priority,
          i.source,
          i.description,
          i.internalNotes ?? '',
        ])
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="one10-inquiries.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/inquiries/:id',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const inquiry = await prisma.inquiry.findUnique({
        where: { id: req.params.id },
        include: { assignedTo: { select: { id: true, name: true, email: true } } },
      });
      if (!inquiry) {
        throw new AppError(404, 'Inquiry not found.', 'NOT_FOUND');
      }
      res.json({ ok: true, data: inquiry });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/inquiries/:id',
  requireAdmin,
  validate(updateInquirySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await prisma.inquiry.update({
        where: { id: req.params.id },
        data: req.body,
      });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'INQUIRY_UPDATED',
        resource: 'Inquiry',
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

router.delete(
  '/inquiries/:id',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await prisma.inquiry.delete({ where: { id: req.params.id } });

      await writeAuditLog({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        action: 'INQUIRY_DELETED',
        resource: 'Inquiry',
        resourceId: deleted.id,
        metadata: { email: deleted.email, businessName: deleted.businessName },
        ipHash: hashIp(getClientIp(req)),
      });

      res.json({ ok: true, deletedId: deleted.id });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
