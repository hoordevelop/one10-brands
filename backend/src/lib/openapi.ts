import { getEnv } from '../config/env';

export function buildOpenApiSpec() {
  const baseUrl = getEnv().API_BASE_URL;
  return {
    openapi: '3.1.0',
    info: {
      title: 'One10 Brands Marketing (tackle.fit) REST API',
      version: '1.0.0',
      description:
        'Production-ready REST API powering tackle.fit contact forms, quote requests, dynamic services & website CMS, secure JWT admin panel, and the HAIDER multi-provider AI agent.',
    },
    servers: [{ url: baseUrl }],
    components: {
      securitySchemes: {
        BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
      },
    },
    paths: {
      '/health': {
        get: {
          tags: ['System'],
          summary: 'Health check with live PostgreSQL and AI provider status',
          responses: { '200': { description: 'Service healthy' } },
        },
      },
      '/api/website/bootstrap': {
        get: {
          tags: ['Website Control'],
          summary: 'Single-call full website payload (brand, hero, controls, services, portfolio, testimonials, FAQs, pages, SEO, analytics)',
          responses: { '200': { description: 'Full website state' } },
        },
      },
      '/api/website/controls': {
        get: { tags: ['Website Control'], summary: 'Read hero, announcement bar, maintenance mode, section toggles, SEO, analytics & contact links' },
        patch: { tags: ['Admin - Website Control'], security: [{ BearerAuth: [] }], summary: 'Update global website controls, hero, banner, maintenance mode, SEO, analytics & contact channels' },
      },
      '/api/pages': {
        get: { tags: ['Pages & Legal CMS'], summary: 'List published pages (/about, /privacy, /terms, custom pages)' },
        post: { tags: ['Admin - Pages CMS'], security: [{ BearerAuth: [] }], summary: 'Create a dynamic page with SEO metadata' },
      },
      '/api/pages/{slugOrId}': {
        get: { tags: ['Pages & Legal CMS'], summary: 'Read full page content and SEO metadata by slug' },
        patch: { tags: ['Admin - Pages CMS'], security: [{ BearerAuth: [] }], summary: 'Update page content, SEO title/description, or publish status' },
        delete: { tags: ['Admin - Pages CMS'], security: [{ BearerAuth: [] }], summary: 'Delete page' },
      },
      '/api/testimonials': {
        get: { tags: ['Content CMS'], summary: 'List published client testimonials' },
        post: { tags: ['Admin - Content'], security: [{ BearerAuth: [] }], summary: 'Add client testimonial' },
      },
      '/api/testimonials/{id}': {
        patch: { tags: ['Admin - Content'], security: [{ BearerAuth: [] }], summary: 'Update client testimonial' },
        delete: { tags: ['Admin - Content'], security: [{ BearerAuth: [] }], summary: 'Delete client testimonial' },
      },
      '/api/contact/inquiries/export.csv': {
        get: { tags: ['Admin - Inquiries'], security: [{ BearerAuth: [] }], summary: 'Export all customer inquiries as CSV' },
      },
      '/api/quotes/export.csv': {
        get: { tags: ['Admin - Quotes'], security: [{ BearerAuth: [] }], summary: 'Export all quote requests as CSV' },
      },
      '/api/contact/challenge': {
        post: {
          tags: ['Contact'],
          summary: 'Issue one-time anti-spam challenge token (tackle.fit/contact compatible)',
          responses: { '200': { description: 'Challenge UUID issued' } },
        },
      },
      '/api/contact': {
        post: {
          tags: ['Contact'],
          summary: 'Submit a customer inquiry from tackle.fit/contact',
          responses: { '201': { description: 'Inquiry saved' }, '400': { description: 'Validation error' } },
        },
      },
      '/api/contact/inquiries': {
        get: {
          tags: ['Admin - Inquiries'],
          security: [{ BearerAuth: [] }],
          summary: 'List and filter customer inquiries',
          responses: { '200': { description: 'Paginated inquiry list' } },
        },
      },
      '/api/contact/inquiries/{id}': {
        get: { tags: ['Admin - Inquiries'], security: [{ BearerAuth: [] }], summary: 'Get inquiry by ID' },
        patch: { tags: ['Admin - Inquiries'], security: [{ BearerAuth: [] }], summary: 'Update inquiry status, priority, or notes' },
        delete: { tags: ['Admin - Inquiries'], security: [{ BearerAuth: [] }], summary: 'Delete inquiry' },
      },
      '/api/quotes': {
        post: {
          tags: ['Quotes'],
          summary: 'Submit a customer quote request for one or more services',
          responses: { '201': { description: 'Quote request saved with reference code' } },
        },
        get: {
          tags: ['Admin - Quotes'],
          security: [{ BearerAuth: [] }],
          summary: 'List and filter quote requests',
        },
      },
      '/api/quotes/{id}': {
        get: { tags: ['Admin - Quotes'], security: [{ BearerAuth: [] }], summary: 'Get quote by ID or referenceCode' },
        patch: { tags: ['Admin - Quotes'], security: [{ BearerAuth: [] }], summary: 'Update quote status, quoted amount, or notes' },
        delete: { tags: ['Admin - Quotes'], security: [{ BearerAuth: [] }], summary: 'Delete quote request' },
      },
      '/api/services': {
        get: { tags: ['Services'], summary: 'List active services dynamically' },
        post: { tags: ['Admin - Services'], security: [{ BearerAuth: [] }], summary: 'Create a service' },
      },
      '/api/services/{slugOrId}': {
        get: { tags: ['Services'], summary: 'Get service detail with related services' },
        patch: { tags: ['Admin - Services'], security: [{ BearerAuth: [] }], summary: 'Update service details dynamically' },
        delete: { tags: ['Admin - Services'], security: [{ BearerAuth: [] }], summary: 'Delete service' },
      },
      '/api/faqs': {
        get: { tags: ['Content CMS'], summary: 'List published FAQs' },
        post: { tags: ['Admin - Content'], security: [{ BearerAuth: [] }], summary: 'Create FAQ' },
      },
      '/api/portfolio': {
        get: { tags: ['Content CMS'], summary: 'List published portfolio projects' },
        post: { tags: ['Admin - Content'], security: [{ BearerAuth: [] }], summary: 'Create portfolio project' },
      },
      '/api/site-settings': {
        get: { tags: ['Content CMS'], summary: 'Read dynamic site settings (brand, contact, process, HAIDER config)' },
      },
      '/api/site-settings/{key}': {
        put: { tags: ['Admin - Content'], security: [{ BearerAuth: [] }], summary: 'Upsert a site setting by key' },
      },
      '/api/haider/status': {
        get: { tags: ['HAIDER AI'], summary: 'Check multi-provider AI readiness (OpenAI / Gemini / Groq)' },
      },
      '/api/haider/context': {
        get: { tags: ['HAIDER AI'], summary: 'Live business knowledge feed (services, FAQs, portfolio, settings)' },
      },
      '/api/haider/chat': {
        get: {
          tags: ['HAIDER AI'],
          summary: 'Load visitor HAIDER chat thread via session cookie (exact tackle.fit widget contract)',
        },
        post: {
          tags: ['HAIDER AI'],
          summary: 'Send message to HAIDER ({ action: "send", message, language: "auto" }) using live DB context',
        },
      },
      '/api/haider/leads': {
        post: { tags: ['HAIDER AI'], summary: 'Save a lead or quote request captured during a HAIDER conversation' },
      },
      '/api/auth/login': {
        post: { tags: ['Auth'], summary: 'Admin login returning JWT access token + rotated refresh token' },
      },
      '/api/auth/refresh': {
        post: { tags: ['Auth'], summary: 'Rotate refresh token and issue a fresh JWT access token' },
      },
      '/api/auth/logout': {
        post: { tags: ['Auth'], summary: 'Revoke refresh token and clear session cookie' },
      },
      '/api/auth/me': {
        get: { tags: ['Auth'], security: [{ BearerAuth: [] }], summary: 'Get authenticated admin profile' },
      },
      '/api/admin/overview': {
        get: { tags: ['Admin'], security: [{ BearerAuth: [] }], summary: 'Real-time dashboard metrics and recent activity' },
      },
      '/api/admin/api-keys': {
        get: { tags: ['Admin'], security: [{ BearerAuth: [] }], summary: 'List integration API keys' },
        post: { tags: ['Admin'], security: [{ BearerAuth: [] }], summary: 'Create scoped API key for HAIDER or Next.js' },
      },
      '/api/admin/audit-logs': {
        get: { tags: ['Admin'], security: [{ BearerAuth: [] }], summary: 'List recent admin audit events' },
      },
    },
  };
}
