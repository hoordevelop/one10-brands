import { Router, Request, Response, NextFunction } from 'express';
import { LeadSource } from '@prisma/client';
import { buildHaiderBusinessContext, generateHaiderReply, getAiStatus } from '../lib/ai';
import { generateQuoteReference, hashIp } from '../lib/crypto';
import { escapeHtml, sendNotificationEmail } from '../lib/email';
import { prisma } from '../lib/prisma';
import { attachOptionalApiKey, getClientIp, requireAdmin } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { aiChatRateLimiter, submissionRateLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { haiderChatSchema, haiderLeadSchema } from '../schemas/haider.schema';

const router = Router();
const HAIDER_SESSION_COOKIE = 'one10_haider_session';

function setHaiderSessionCookie(res: Response, sessionId: string): void {
  res.cookie(HAIDER_SESSION_COOKIE, sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/api/haider',
    maxAge: 14 * 24 * 60 * 60 * 1000, // 14 days
  });
}

function serializeMessages(
  messages: Array<{ id: string; role: string; content: string; createdAt: Date }>
) {
  return messages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    createdAt: m.createdAt.toISOString(),
  }));
}

/**
 * GET /api/haider/status
 * Reports multi-provider AI readiness (never exposes secrets).
 */
router.get('/status', (_req: Request, res: Response) => {
  res.json({ ok: true, ai: getAiStatus() });
});

/**
 * GET /api/haider/context
 * Real-time business knowledge feed for HAIDER AI Agent on tackle.fit.
 */
router.get(
  '/context',
  attachOptionalApiKey,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const context = await buildHaiderBusinessContext();
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json({ ok: true, data: context });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/haider/chat
 * Exact contract expected by https://tackle.fit HAIDER widget on dialog open.
 * Resolves session from HttpOnly cookie (or ?sessionId=<uuid>) and returns { ok: true, messages }.
 */
router.get('/chat', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const querySessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
    const cookieSessionId =
      typeof req.cookies?.[HAIDER_SESSION_COOKIE] === 'string'
        ? (req.cookies[HAIDER_SESSION_COOKIE] as string)
        : undefined;
    const sessionId = querySessionId || cookieSessionId;

    res.setHeader('Cache-Control', 'no-store');

    if (!sessionId) {
      res.json({ ok: true, messages: [] });
      return;
    }

    const session = await prisma.aiChatSession.findUnique({
      where: { id: sessionId },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 50,
        },
      },
    });

    if (!session) {
      res.json({ ok: true, messages: [] });
      return;
    }

    res.json({
      ok: true,
      sessionId: session.id,
      messages: serializeMessages(session.messages),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/haider/chat
 * Exact contract expected by https://tackle.fit HAIDER widget ({ action: "send", message, language })
 * AND API clients. Returns { ok, sessionId, reply, provider, model, messages }.
 */
router.post(
  '/chat',
  aiChatRateLimiter,
  attachOptionalApiKey,
  validate(haiderChatSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as {
        action: 'send';
        sessionId?: string;
        message: string;
        language: string;
        visitor?: { name?: string; email?: string; whatsapp?: string };
      };

      const cookieSessionId =
        typeof req.cookies?.[HAIDER_SESSION_COOKIE] === 'string'
          ? (req.cookies[HAIDER_SESSION_COOKIE] as string)
          : undefined;
      const effectiveSessionId = body.sessionId || cookieSessionId;

      let session = effectiveSessionId
        ? await prisma.aiChatSession.findUnique({
            where: { id: effectiveSessionId },
            include: {
              messages: {
                orderBy: { createdAt: 'asc' },
                take: 30,
              },
            },
          })
        : null;

      if (!session) {
        session = await prisma.aiChatSession.create({
          data: {
            visitorName: body.visitor?.name ?? null,
            visitorEmail: body.visitor?.email?.toLowerCase() ?? null,
            visitorWhatsapp: body.visitor?.whatsapp ?? null,
            language: body.language,
          },
          include: { messages: true },
        });
      } else if (body.visitor) {
        await prisma.aiChatSession.update({
          where: { id: session.id },
          data: {
            ...(body.visitor.name ? { visitorName: body.visitor.name } : {}),
            ...(body.visitor.email ? { visitorEmail: body.visitor.email.toLowerCase() } : {}),
            ...(body.visitor.whatsapp ? { visitorWhatsapp: body.visitor.whatsapp } : {}),
          },
        });
      }

      setHaiderSessionCookie(res, session.id);

      const history = session.messages
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }));

      const result = await generateHaiderReply({
        history,
        message: body.message,
        language: body.language,
      });

      const [userMsg, assistantMsg] = await prisma.$transaction([
        prisma.aiChatMessage.create({
          data: {
            sessionId: session.id,
            role: 'user',
            content: body.message,
          },
        }),
        prisma.aiChatMessage.create({
          data: {
            sessionId: session.id,
            role: 'assistant',
            content: result.reply,
            provider: result.provider,
            model: result.model,
          },
        }),
        prisma.aiChatSession.update({
          where: { id: session.id },
          data: {
            provider: result.provider,
            model: result.model,
            language: body.language,
          },
        }),
      ]);

      const fullMessages = [...session.messages, userMsg, assistantMsg];

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        sessionId: session.id,
        reply: result.reply,
        provider: result.provider,
        model: result.model,
        messages: serializeMessages(fullMessages),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/haider/leads
 * Captures leads or quote requests collected inside HAIDER chat directly into PostgreSQL.
 */
router.post(
  '/leads',
  submissionRateLimiter,
  attachOptionalApiKey,
  validate(haiderLeadSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as {
        type: 'inquiry' | 'quote';
        sessionId?: string;
        fullName: string;
        businessName: string;
        email: string;
        whatsapp: string;
        service?: string;
        serviceSlugs?: string[];
        budget?: string;
        timeline?: string;
        description: string;
      };

      const ipHash = hashIp(getClientIp(req));

      if (body.type === 'quote') {
        const slugs = body.serviceSlugs?.length
          ? Array.from(new Set(body.serviceSlugs))
          : [body.service || 'digital-marketing'];

        const validServices = await prisma.service.findMany({
          where: { slug: { in: slugs }, isActive: true },
          select: { slug: true },
        });

        const resolvedSlugs =
          validServices.length > 0 ? validServices.map((s) => s.slug) : ['digital-marketing'];

        const quote = await prisma.quoteRequest.create({
          data: {
            referenceCode: generateQuoteReference(),
            fullName: body.fullName,
            businessName: body.businessName,
            email: body.email.toLowerCase(),
            whatsapp: body.whatsapp,
            serviceSlugs: resolvedSlugs,
            projectScope: body.description,
            budgetRange: body.budget ?? null,
            timeline: body.timeline ?? null,
            source: LeadSource.HAIDER_AI,
            ipHash,
          },
        });

        if (body.sessionId) {
          await prisma.aiChatSession
            .update({
              where: { id: body.sessionId },
              data: {
                leadCaptured: true,
                visitorName: body.fullName,
                visitorEmail: body.email.toLowerCase(),
                visitorWhatsapp: body.whatsapp,
              },
            })
            .catch(() => {});
        }

        const emailStatus = await sendNotificationEmail({
          subject: `[HAIDER Quote ${quote.referenceCode}] ${body.businessName}`,
          replyTo: body.email,
          html: `<p>Captured by HAIDER AI Agent.</p><p><strong>Name:</strong> ${escapeHtml(
            body.fullName
          )}</p><p><strong>Email:</strong> ${escapeHtml(body.email)}</p><p><strong>WhatsApp:</strong> ${escapeHtml(
            body.whatsapp
          )}</p><p><strong>Scope:</strong> ${escapeHtml(body.description)}</p>`,
        });

        res.status(201).json({
          ok: true,
          type: 'quote',
          id: quote.id,
          referenceCode: quote.referenceCode,
          email: emailStatus,
        });
        return;
      }

      // Inquiry mode
      const requestedSlug = body.service || body.serviceSlugs?.[0] || 'digital-marketing';
      const serviceExists = await prisma.service.findFirst({
        where: { slug: requestedSlug, isActive: true },
        select: { slug: true },
      });

      const inquiry = await prisma.inquiry.create({
        data: {
          fullName: body.fullName,
          businessName: body.businessName,
          email: body.email.toLowerCase(),
          whatsapp: body.whatsapp,
          serviceSlug: serviceExists ? serviceExists.slug : 'digital-marketing',
          budget: body.budget ?? null,
          description: body.description,
          source: LeadSource.HAIDER_AI,
          ipHash,
        },
      });

      if (body.sessionId) {
        await prisma.aiChatSession
          .update({
            where: { id: body.sessionId },
            data: {
              leadCaptured: true,
              visitorName: body.fullName,
              visitorEmail: body.email.toLowerCase(),
              visitorWhatsapp: body.whatsapp,
            },
          })
          .catch(() => {});
      }

      const emailStatus = await sendNotificationEmail({
        subject: `[HAIDER Lead] ${body.businessName} — ${inquiry.serviceSlug}`,
        replyTo: body.email,
        html: `<p>Captured by HAIDER AI Agent.</p><p><strong>Name:</strong> ${escapeHtml(
          body.fullName
        )}</p><p><strong>Email:</strong> ${escapeHtml(body.email)}</p><p><strong>WhatsApp:</strong> ${escapeHtml(
          body.whatsapp
        )}</p><p><strong>Message:</strong> ${escapeHtml(body.description)}</p>`,
      });

      res.status(201).json({
        ok: true,
        type: 'inquiry',
        id: inquiry.id,
        email: emailStatus,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Admin HAIDER Session Management
 */
router.get('/sessions', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
    const sessions = await prisma.aiChatSession.findMany({
      orderBy: { updatedAt: 'desc' },
      take: limit,
      include: {
        _count: { select: { messages: true } },
      },
    });
    res.json({ ok: true, data: sessions });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/sessions/:id',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await prisma.aiChatSession.findUnique({
        where: { id: req.params.id },
        include: {
          messages: { orderBy: { createdAt: 'asc' } },
        },
      });
      if (!session) {
        throw new AppError(404, 'Chat session not found.', 'NOT_FOUND');
      }
      res.json({ ok: true, data: session });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/sessions/:id',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await prisma.aiChatSession.delete({ where: { id: req.params.id } });
      res.json({ ok: true, deletedId: deleted.id });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
