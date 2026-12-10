/**
 * Drop-in Next.js rewrites snippet for https://tackle.fit (next.config.mjs / next.config.ts)
 *
 * Notice how this keeps your existing free HAIDER AI route (/api/haider/*) untouched on Vercel
 * while routing all website control, contact, quote, services, pages, portfolio, FAQs, and
 * admin traffic cleanly to your deployed custom REST API!
 */

const BACKEND_API_URL = (process.env.BACKEND_API_URL || 'http://64.202.190.146:4000').replace(/\/$/, '');

/**
 * beforeFiles so these paths win over the Next route handlers.
 * /api/haider/* stays on the Next app.
 * /api/admin/haider and /admin/haider stay on the Next app so HAIDER settings
 * remain available. /admin itself is the One10 Studio sign-in.
 */
export function tackleFitRewrites() {
  const pairs = [
    ['/admin', '/admin/'],
    ['/admin/', '/admin/'],
    ['/admin/:path((?!haider$).*)', '/admin/:path'],
    ['/health', '/health'],
    ['/api/docs', '/api/docs'],
    ['/api/openapi.json', '/api/openapi.json'],
    ['/api/contact/:path*', '/api/contact/:path*'],
    ['/api/contact', '/api/contact'],
    ['/api/quotes/:path*', '/api/quotes/:path*'],
    ['/api/quotes', '/api/quotes'],
    ['/api/services/:path*', '/api/services/:path*'],
    ['/api/services', '/api/services'],
    ['/api/website/:path*', '/api/website/:path*'],
    ['/api/pages/:path*', '/api/pages/:path*'],
    ['/api/pages', '/api/pages'],
    ['/api/faqs/:path*', '/api/faqs/:path*'],
    ['/api/faqs', '/api/faqs'],
    ['/api/portfolio/:path*', '/api/portfolio/:path*'],
    ['/api/portfolio', '/api/portfolio'],
    ['/api/testimonials/:path*', '/api/testimonials/:path*'],
    ['/api/testimonials', '/api/testimonials'],
    ['/api/site-settings/:path*', '/api/site-settings/:path*'],
    ['/api/site-settings', '/api/site-settings'],
    ['/api/auth/:path*', '/api/auth/:path*'],
    ['/api/admin/:path((?!haider$).*)', '/api/admin/:path'],
    ['/api/admin/:path((?!haider$).*)/:rest*', '/api/admin/:path/:rest*'],
  ];
  return {
    beforeFiles: pairs.map(([source, destination]) => ({
      source,
      destination: `${BACKEND_API_URL}${destination}`,
    })),
  };
}
