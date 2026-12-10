import path from 'path';
import express, { Request, Response } from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { getAllowedOrigins, getEnv } from './config/env';
import { getAiStatus } from './lib/ai';
import { buildOpenApiSpec } from './lib/openapi';
import { prisma } from './lib/prisma';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { globalRateLimiter } from './middleware/rateLimit';
import apiRouter from './routes';

export function createApp() {
  const env = getEnv();
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} is not allowed by CORS policy.`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
    })
  );

  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '512kb' }));
  app.use(express.urlencoded({ extended: true, limit: '256kb' }));

  if (env.NODE_ENV !== 'test') {
    app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  app.use('/api', globalRateLimiter);

  // Health Check
  app.get('/health', async (_req: Request, res: Response) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        ok: true,
        service: 'tackle-fit-api',
        database: 'connected',
        ai: getAiStatus(),
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        ok: false,
        service: 'tackle-fit-api',
        database: 'disconnected',
        timestamp: new Date().toISOString(),
      });
    }
  });

  // OpenAPI JSON Spec & Docs Endpoint
  app.get('/api/openapi.json', (_req: Request, res: Response) => {
    res.json(buildOpenApiSpec());
  });

  app.get('/api/docs', (_req: Request, res: Response) => {
    const spec = buildOpenApiSpec();
    const rows = Object.entries(spec.paths)
      .flatMap(([routePath, methods]) =>
        Object.entries(methods as Record<string, { tags?: string[]; summary?: string }>).map(
          ([method, meta]) =>
            `<tr><td><span class="badge ${method}">${method.toUpperCase()}</span></td><td><code>${routePath}</code></td><td>${
              meta.tags?.[0] ?? ''
            }</td><td>${meta.summary ?? ''}</td></tr>`
        )
      )
      .join('');

    res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>One10 Brands API Reference</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #090909; color: #f5f5f5; padding: 32px; }
    .wrap { max-width: 1100px; margin: 0 auto; }
    h1 { margin: 0 0 8px; letter-spacing: 0.04em; text-transform: uppercase; }
    p { color: #a1a1a1; }
    a { color: #ff5b61; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; background: #121212; border: 1px solid #262626; }
    th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid #222; font-size: 14px; }
    th { background: #171717; color: #bbb; text-transform: uppercase; font-size: 12px; letter-spacing: 0.06em; }
    code { color: #fff; background: #1d1d1d; padding: 2px 6px; border-radius: 4px; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 11px; }
    .get { background: #123b2c; color: #5ef2b6; }
    .post { background: #3b171b; color: #ff7b80; }
    .patch, .put { background: #3b2d12; color: #ffd06b; }
    .delete { background: #4a1212; color: #ff9c9c; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>One10 Brands Marketing — REST API</h1>
    <p>Machine-readable OpenAPI 3.1 spec: <a href="/api/openapi.json">/api/openapi.json</a> &middot; Admin Panel: <a href="/admin">/admin</a> &middot; Health: <a href="/health">/health</a></p>
    <table>
      <thead><tr><th>Method</th><th>Endpoint</th><th>Group</th><th>Description</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
</body>
</html>`);
  });

  // Main REST API
  app.use('/api', apiRouter);

  // Admin Panel SPA (One10 Studio Dark Theme)
  const adminPublicDir = path.resolve(process.cwd(), 'public', 'admin');
  app.use('/admin', express.static(adminPublicDir));
  app.get('/admin/*', (_req: Request, res: Response) => {
    res.sendFile(path.join(adminPublicDir, 'index.html'));
  });

  app.get('/', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      name: 'One10 Brands Marketing (tackle.fit) Custom REST API',
      version: '1.0.0',
      links: {
        health: '/health',
        docs: '/api/docs',
        openapi: '/api/openapi.json',
        adminPanel: '/admin',
        websiteBootstrap: '/api/website/bootstrap',
        services: '/api/services',
        pages: '/api/pages',
        testimonials: '/api/testimonials',
        haiderContext: '/api/haider/context',
      },
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
