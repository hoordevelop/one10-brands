import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import EmbeddedPostgres from 'embedded-postgres';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';

const TEST_PORT = 5439;
const TEST_DB = 'tackle_fit_test';
const PG_DATA_DIR = path.resolve(process.cwd(), '.pg-test-data');
const ADMIN_EMAIL = 'admin@tackle.fit';
const ADMIN_PASSWORD = 'TestPassword@One10!2026';

let pg: EmbeddedPostgres;
let app: Express;
let prismaClient: typeof import('../src/lib/prisma').prisma;

describe('One10 Brands Marketing (tackle.fit) REST API — Real PostgreSQL E2E', () => {
  beforeAll(async () => {
    if (fs.existsSync(PG_DATA_DIR)) {
      fs.rmSync(PG_DATA_DIR, { recursive: true, force: true });
    }

    pg = new EmbeddedPostgres({
      databaseDir: PG_DATA_DIR,
      user: 'one10_test',
      password: 'one10_test_password',
      port: TEST_PORT,
      persistent: false,
    });

    await pg.initialise();
    await pg.start();
    await pg.createDatabase(TEST_DB);

    const dbUrl = `postgresql://one10_test:one10_test_password@127.0.0.1:${TEST_PORT}/${TEST_DB}?schema=public`;
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = dbUrl;
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-key-32-chars-minimum-value';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key-32-chars-minimum-value';
    process.env.IP_HASH_SALT = 'test-ip-hash-salt-value';
    process.env.ADMIN_EMAIL = ADMIN_EMAIL;
    process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
    process.env.OPENAI_API_KEY = '';
    process.env.GEMINI_API_KEY = '';
    process.env.GROQ_API_KEY = '';
    process.env.RESEND_API_KEY = '';

    // Push Prisma schema to the real PostgreSQL instance
    execSync('npx prisma db push --skip-generate --accept-data-loss', {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: 'pipe',
    });

    const { resetEnvCache } = await import('../src/config/env');
    resetEnvCache();

    const { prisma } = await import('../src/lib/prisma');
    prismaClient = prisma;

    const { runSeed } = await import('../prisma/seed');
    await runSeed(prismaClient);

    const { createApp } = await import('../src/app');
    app = createApp();
  });

  afterAll(async () => {
    if (prismaClient) {
      await prismaClient.$disconnect();
    }
    if (pg) {
      await pg.stop();
    }
    if (fs.existsSync(PG_DATA_DIR)) {
      fs.rmSync(PG_DATA_DIR, { recursive: true, force: true });
    }
  });

  it('GET /health verifies live PostgreSQL connectivity and AI status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.database).toBe('connected');
    expect(res.body.ai.activeProvider).toBeNull();
  });

  it('serves Admin Panel HTML and OpenAPI 3.1 docs', async () => {
    const adminRes = await request(app).get('/admin/');
    expect(adminRes.status).toBe(200);
    expect(adminRes.text).toContain('ONE10 STUDIO');

    const specRes = await request(app).get('/api/openapi.json');
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toBe('3.1.0');
    expect(specRes.body.paths['/api/contact']).toBeDefined();

    const docsRes = await request(app).get('/api/docs');
    expect(docsRes.status).toBe(200);
    expect(docsRes.text).toContain('One10 Brands Marketing');
  });

  it('lists all 12 seeded One10 services and resolves service details + related services', async () => {
    const listRes = await request(app).get('/api/services');
    expect(listRes.status).toBe(200);
    expect(listRes.body.count).toBe(12);
    expect(listRes.body.data[0].slug).toBe('digital-marketing');
    expect(listRes.body.data[11].slug).toBe('digital-growth');

    const detailRes = await request(app).get('/api/services/meta-ads');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.title).toBe('Meta Ads');
    expect(Array.isArray(detailRes.body.data.relatedServices)).toBe(true);
    expect(detailRes.body.data.relatedServices.length).toBeGreaterThan(0);
  });

  it('enforces tackle.fit/contact challenge, validation, honeypot, and anti-replay', async () => {
    // 1. Validation error for short description
    const invalidRes = await request(app).post('/api/contact').send({
      fullName: 'Ali Raza',
      businessName: 'Raza Motors',
      email: 'ali@example.com',
      whatsapp: '+923001234567',
      service: 'meta-ads',
      description: 'Too short',
    });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.fieldErrors.description).toBeDefined();

    // 2. Missing challenge token blocked
    const noChallengeRes = await request(app).post('/api/contact').send({
      fullName: 'Ali Raza',
      businessName: 'Raza Motors',
      email: 'ali@example.com',
      whatsapp: '+923001234567',
      service: 'meta-ads',
      description: 'We need Meta Ads lead generation campaigns for our showroom in Lahore.',
    });
    expect(noChallengeRes.status).toBe(400);
    expect(noChallengeRes.body.code).toBe('CHALLENGE_REQUIRED');

    // 3. Issue challenge and submit real inquiry
    const chalRes = await request(app).post('/api/contact/challenge').send({});
    expect(chalRes.status).toBe(200);
    expect(chalRes.body.ok).toBe(true);
    const challengeId = chalRes.body.challengeId as string;

    const createRes = await request(app).post('/api/contact').send({
      fullName: 'Ali Raza',
      businessName: 'Raza Motors',
      email: 'ali@razamotors.pk',
      whatsapp: '+923001234567',
      service: 'meta-ads',
      budget: '$1,500 - $3,000 / month',
      description: 'We need Meta Ads lead generation campaigns for our showroom in Lahore.',
      website: '',
      challengeId,
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.ok).toBe(true);
    expect(createRes.body.email).toBe('not_configured');
    expect(createRes.body.id).toBeDefined();

    // 4. Replaying same challengeId must fail atomically
    const replayRes = await request(app).post('/api/contact').send({
      fullName: 'Ali Raza',
      businessName: 'Raza Motors',
      email: 'ali@razamotors.pk',
      whatsapp: '+923001234567',
      service: 'meta-ads',
      description: 'Trying to replay the exact same challenge token a second time.',
      challengeId,
    });
    expect(replayRes.status).toBe(400);
    expect(replayRes.body.code).toBe('CHALLENGE_INVALID');

    // 5. Honeypot filled must NOT save to DB
    const countBefore = await prismaClient.inquiry.count();
    const botRes = await request(app).post('/api/contact').send({
      fullName: 'Bot User',
      businessName: 'Spam Corp',
      email: 'bot@spam.example',
      whatsapp: '+1234567890',
      service: 'seo',
      description: 'Automated spam submission filling hidden website honeypot field.',
      website: 'https://spam-link.example',
    });
    expect(botRes.status).toBe(200);
    expect(await prismaClient.inquiry.count()).toBe(countBefore);
  });

  it('accepts multi-service quote requests and validates service slugs', async () => {
    const badSlugRes = await request(app).post('/api/quotes').send({
      fullName: 'Sara Khan',
      businessName: 'Khan Apparel',
      email: 'sara@khanapparel.com',
      whatsapp: '+971501234567',
      serviceSlugs: ['non-existent-service'],
      projectScope: 'Complete e-commerce redesign and Meta Ads launch for Q3.',
    });
    expect(badSlugRes.status).toBe(400);
    expect(badSlugRes.body.code).toBe('INVALID_SERVICE');

    const quoteRes = await request(app).post('/api/quotes').send({
      fullName: 'Sara Khan',
      businessName: 'Khan Apparel',
      email: 'sara@khanapparel.com',
      whatsapp: '+971501234567',
      websiteUrl: 'https://khanapparel.example',
      serviceSlugs: ['website-development', 'meta-ads', 'whatsapp-marketing'],
      projectScope: 'Build a conversion-focused e-commerce store paired with Meta Ads and WhatsApp follow-up.',
      budgetRange: '$4,000 - $6,000',
      timeline: '4-6 weeks',
    });
    expect(quoteRes.status).toBe(201);
    expect(quoteRes.body.ok).toBe(true);
    expect(quoteRes.body.referenceCode).toMatch(/^QTE-\d{4}-[A-F0-9]{6}$/);
  });

  it('handles full Admin Auth (login, token rotation, logout), CRUD, CMS, HAIDER, and API keys', async () => {
    // Unauthenticated admin access blocked
    const unauthRes = await request(app).get('/api/admin/overview');
    expect(unauthRes.status).toBe(401);

    // Wrong password rejected
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: 'WrongPassword123' });
    expect(badLogin.status).toBe(401);

    // Valid login
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.accessToken).toBeTruthy();
    expect(loginRes.body.refreshToken).toBeTruthy();

    const firstRefresh = loginRes.body.refreshToken as string;

    // Refresh token rotation
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(refreshRes.status).toBe(200);
    const accessToken = refreshRes.body.accessToken as string;
    const secondRefresh = refreshRes.body.refreshToken as string;
    expect(secondRefresh).not.toBe(firstRefresh);

    // Old refresh token is now revoked
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(reuseRes.status).toBe(401);

    const authHeader = { Authorization: `Bearer ${accessToken}` };

    // Admin overview
    const overviewRes = await request(app).get('/api/admin/overview').set(authHeader);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.metrics.services.active).toBe(12);
    expect(overviewRes.body.metrics.inquiries.total).toBeGreaterThanOrEqual(1);
    expect(overviewRes.body.metrics.quotes.total).toBeGreaterThanOrEqual(1);

    // Manage inquiry
    const inqList = await request(app).get('/api/contact/inquiries').set(authHeader);
    expect(inqList.status).toBe(200);
    const inquiryId = inqList.body.data[0].id as string;

    const inqPatch = await request(app)
      .patch(`/api/contact/inquiries/${inquiryId}`)
      .set(authHeader)
      .send({ status: 'QUALIFIED', priority: 'HIGH', internalNotes: 'Scheduled WhatsApp call.' });
    expect(inqPatch.status).toBe(200);
    expect(inqPatch.body.data.status).toBe('QUALIFIED');

    // Manage quote
    const quoteList = await request(app).get('/api/quotes').set(authHeader);
    const quoteId = quoteList.body.data[0].id as string;
    const quotePatch = await request(app)
      .patch(`/api/quotes/${quoteId}`)
      .set(authHeader)
      .send({ status: 'QUOTED', quotedAmount: 4800, currency: 'USD', internalNotes: 'Proposal sent.' });
    expect(quotePatch.status).toBe(200);
    expect(quotePatch.body.data.status).toBe('QUOTED');
    expect(Number(quotePatch.body.data.quotedAmount)).toBe(4800);

    // Dynamic Service Create -> Reflected in HAIDER context -> Update -> Delete
    const svcCreate = await request(app)
      .post('/api/services')
      .set(authHeader)
      .send({
        slug: 'ai-chatbots',
        displayOrder: 13,
        title: 'AI Agents & Automation',
        subtitle: 'Custom multilingual AI sales and support agents like HAIDER.',
        intro: 'Deploy custom AI assistants trained on your live business catalog and connected to your CRM.',
        covers: ['Multilingual chat', 'Lead qualification', 'CRM handoff'],
        processSteps: [{ title: 'Knowledge Mapping', description: 'Connect live services and FAQs.' }],
        fitCriteria: ['Businesses needing 24/7 lead qualification in Urdu, Arabic, and English.'],
        isActive: true,
      });
    expect(svcCreate.status).toBe(201);
    const createdSvcId = svcCreate.body.data.id as string;

    const haiderCtx = await request(app).get('/api/haider/context');
    expect(haiderCtx.status).toBe(200);
    expect(haiderCtx.body.data.services.some((s: { slug: string }) => s.slug === 'ai-chatbots')).toBe(true);

    const svcPatch = await request(app)
      .patch(`/api/services/${createdSvcId}`)
      .set(authHeader)
      .send({ isFeatured: true });
    expect(svcPatch.status).toBe(200);
    expect(svcPatch.body.data.isFeatured).toBe(true);

    const svcDelete = await request(app)
      .delete(`/api/services/${createdSvcId}`)
      .set(authHeader);
    expect(svcDelete.status).toBe(200);

    // Portfolio & FAQ CMS
    const portCreate = await request(app)
      .post('/api/portfolio')
      .set(authHeader)
      .send({
        slug: 'gulf-clinic-growth',
        title: 'Gulf Aesthetics Growth System',
        clientName: 'Gulf Aesthetics',
        industry: 'Healthcare',
        serviceSlugs: ['meta-ads', 'whatsapp-marketing'],
        summary: 'Full-funnel Meta Ads and automated WhatsApp booking workflow.',
        results: ['2.8x booked consultations in 90 days'],
      });
    expect(portCreate.status).toBe(201);

    const portPublic = await request(app).get('/api/portfolio');
    expect(portPublic.status).toBe(200);
    expect(portPublic.body.count).toBe(1);

    // Full Website Control: bootstrap, controls update, pages CMS, testimonials, and CSV exports
    const bootBefore = await request(app).get('/api/website/bootstrap');
    expect(bootBefore.status).toBe(200);
    expect(bootBefore.body.services.length).toBe(12);
    expect(bootBefore.body.whyOne10.length).toBe(6);
    expect(bootBefore.body.process.length).toBe(5);
    expect(bootBefore.body.pages.some((p: { slug: string }) => p.slug === 'about')).toBe(true);
    expect(bootBefore.body.pages.some((p: { slug: string }) => p.slug === 'privacy')).toBe(true);
    expect(bootBefore.body.pages.some((p: { slug: string }) => p.slug === 'terms')).toBe(true);

    const ctrlPatch = await request(app)
      .patch('/api/website/controls')
      .set(authHeader)
      .send({
        announcementBar: {
          enabled: true,
          text: 'Now accepting Q3 Meta & Google Ads retainers',
          ctaLabel: 'Request Quote',
          ctaHref: '/contact',
        },
        hero: { headline: 'WE SCALE BRANDS. WE ENGINEER GROWTH.' },
        analytics: { googleAnalyticsId: 'G-ONE10TEST1' },
        contact: {
          socialLinks: { instagram: 'https://instagram.com/one10brands' },
        },
      });
    expect(ctrlPatch.status).toBe(200);
    expect(ctrlPatch.body.controls.announcementBar.enabled).toBe(true);
    expect(ctrlPatch.body.contact.socialProfilesConnected).toBe(true);

    const bootAfter = await request(app).get('/api/website/bootstrap');
    expect(bootAfter.body.controls.hero.headline).toBe('WE SCALE BRANDS. WE ENGINEER GROWTH.');
    expect(bootAfter.body.controls.analytics.googleAnalyticsId).toBe('G-ONE10TEST1');

    // Dynamic Pages CMS (/about read + custom page CRUD)
    const aboutRes = await request(app).get('/api/pages/about');
    expect(aboutRes.status).toBe(200);
    expect(aboutRes.body.data.slug).toBe('about');

    const newPage = await request(app)
      .post('/api/pages')
      .set(authHeader)
      .send({
        slug: 'partners',
        title: 'Agency Partners',
        body: 'Information for strategic referral and technology partners working with One10.',
        metaTitle: 'Partners · One10',
      });
    expect(newPage.status).toBe(201);
    await request(app).delete('/api/pages/partners').set(authHeader).expect(200);

    // Client Testimonials CMS
    const revCreate = await request(app)
      .post('/api/testimonials')
      .set(authHeader)
      .send({
        clientName: 'Tariq Mahmood',
        role: 'Managing Director',
        companyName: 'Al-Noor Logistics',
        quote: 'One10 rebuilt our website and Google Ads pipeline with crystal-clear weekly reporting.',
        rating: 5,
        isFeatured: true,
      });
    expect(revCreate.status).toBe(201);
    const revPublic = await request(app).get('/api/testimonials');
    expect(revPublic.status).toBe(200);
    expect(revPublic.body.count).toBe(1);

    // CSV Exports for Inquiries and Quote Requests
    const inqCsv = await request(app).get('/api/contact/inquiries/export.csv').set(authHeader);
    expect(inqCsv.status).toBe(200);
    expect(inqCsv.headers['content-type']).toContain('text/csv');
    expect(inqCsv.text).toContain('Raza Motors');

    const quoteCsv = await request(app).get('/api/quotes/export.csv').set(authHeader);
    expect(quoteCsv.status).toBe(200);
    expect(quoteCsv.headers['content-type']).toContain('text/csv');
    expect(quoteCsv.text).toContain('Khan Apparel');

    // Exact live tackle.fit HAIDER widget GET /api/haider/chat contract
    const emptyThread = await request(app).get('/api/haider/chat');
    expect(emptyThread.status).toBe(200);
    expect(emptyThread.body).toEqual({ ok: true, messages: [] });
    expect(emptyThread.headers['cache-control']).toBe('no-store');

    // Exact live tackle.fit HAIDER widget POST payload ({ action: "send", message, language: "auto" })
    // Cleanly signals 503 when no LLM key configured, while setting the session cookie
    const chatRes = await request(app)
      .post('/api/haider/chat')
      .send({ action: 'send', message: 'What services does One10 offer?', language: 'auto' });
    expect(chatRes.status).toBe(503);
    expect(chatRes.body.code).toBe('AI_PROVIDER_NOT_CONFIGURED');
    const cookies = chatRes.headers['set-cookie'];
    expect(Array.isArray(cookies) && cookies.some((c: string) => c.startsWith('one10_haider_session='))).toBe(true);

    // HAIDER lead capture (inquiry + quote)
    const haiderLead = await request(app).post('/api/haider/leads').send({
      type: 'inquiry',
      fullName: 'Bilal Ahmed',
      businessName: 'Bilal Real Estate',
      email: 'bilal@example.pk',
      whatsapp: '+923211234567',
      service: 'google-ads',
      description: 'Asked HAIDER about Google Ads lead generation for Dubai properties.',
    });
    expect(haiderLead.status).toBe(201);
    expect(haiderLead.body.type).toBe('inquiry');

    // API Key generation, usage (bypassing browser challenge for server-to-server), and revocation
    const keyCreate = await request(app)
      .post('/api/admin/api-keys')
      .set(authHeader)
      .send({ name: 'HAIDER Integration', scopes: ['haider:read', 'haider:write'] });
    expect(keyCreate.status).toBe(201);
    const rawKey = keyCreate.body.rawKey as string;
    const keyId = keyCreate.body.data.id as string;

    const apiKeyContact = await request(app)
      .post('/api/contact')
      .set('X-API-Key', rawKey)
      .send({
        fullName: 'Server Sync Lead',
        businessName: 'Partner App',
        email: 'sync@partner.example',
        whatsapp: '+97455001122',
        service: 'crm-development',
        description: 'Submitted server-to-server using scoped integration API key.',
      });
    expect(apiKeyContact.status).toBe(201);

    await request(app).delete(`/api/admin/api-keys/${keyId}`).set(authHeader).expect(200);

    const revokedAttempt = await request(app)
      .get('/api/haider/context')
      .set('X-API-Key', rawKey);
    expect(revokedAttempt.status).toBe(401);

    // Audit logs recorded admin actions
    const auditRes = await request(app).get('/api/admin/audit-logs').set(authHeader);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(5);

    // Logout revokes refresh token
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .send({ refreshToken: secondRefresh });
    expect(logoutRes.status).toBe(200);
  });
});
