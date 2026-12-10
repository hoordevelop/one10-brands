/**
 * Drop-in TypeScript API Client for https://tackle.fit (Next.js App Router)
 * and the HAIDER AI Agent widget.
 *
 * Set in your Next.js Vercel project Environment Variables:
 *   NEXT_PUBLIC_API_URL="https://api.tackle.fit"
 *   HAIDER_API_KEY="one10_live_..."   (server-only, optional for trusted server actions)
 */

const API_BASE =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) ||
  'http://localhost:4000';

export interface ServiceDto {
  id: string;
  slug: string;
  displayOrder: number;
  title: string;
  subtitle: string;
  intro: string;
  covers: string[];
  processSteps: Array<{ title: string; description: string }>;
  fitCriteria: string[];
  relatedSlugs: string[];
  startingPrice?: string | null;
  pricingNote?: string | null;
  isFeatured: boolean;
  isActive: boolean;
}

export interface ContactSubmissionPayload {
  fullName: string;
  businessName: string;
  email: string;
  whatsapp: string;
  service: string;
  budget?: string;
  description: string;
  website?: string;
  challengeId: string;
}

export interface QuoteSubmissionPayload {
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
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw Object.assign(new Error(data?.error || 'API request failed'), {
      status: res.status,
      code: data?.code,
      fieldErrors: data?.fieldErrors,
    });
  }
  return data as T;
}

export const tackleFitApi = {
  /** Matches existing tackle.fit /contact challenge flow */
  createContactChallenge: (purpose: 'contact' | 'quote' = 'contact') =>
    requestJson<{ ok: true; challengeId: string; expiresAt: string }>('/api/contact/challenge', {
      method: 'POST',
      body: JSON.stringify({ purpose }),
    }),

  /** Matches existing tackle.fit /contact submission payload */
  submitContactInquiry: (payload: ContactSubmissionPayload) =>
    requestJson<{
      ok: true;
      id: string;
      email: 'sent' | 'failed' | 'not_configured';
    }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** Dedicated Quote Request endpoint */
  submitQuoteRequest: (payload: QuoteSubmissionPayload) =>
    requestJson<{
      ok: true;
      id: string;
      referenceCode: string;
      email: 'sent' | 'failed' | 'not_configured';
    }>('/api/quotes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** Full Website Control & Dynamic Pages */
  getWebsiteBootstrap: () =>
    requestJson<{
      ok: true;
      generatedAt: string;
      brand: Record<string, unknown> | null;
      contact: Record<string, unknown> | null;
      controls: Record<string, unknown> | null;
      process: Array<{ step: string; title: string; description?: string }>;
      whyOne10: Array<{ title: string; description: string }>;
      services: ServiceDto[];
      featuredServices: ServiceDto[];
      portfolio: Array<Record<string, unknown>>;
      testimonials: Array<Record<string, unknown>>;
      homeFaqs: Array<{ id: string; question: string; answer: string; category: string }>;
      pages: Array<{ slug: string; title: string; metaTitle?: string | null; metaDescription?: string | null }>;
    }>('/api/website/bootstrap', { next: { revalidate: 30 } } as RequestInit),

  getPageBySlug: (slug: string) =>
    requestJson<{
      ok: true;
      data: {
        id: string;
        slug: string;
        title: string;
        eyebrow?: string | null;
        subtitle?: string | null;
        body: string;
        metaTitle?: string | null;
        metaDescription?: string | null;
      };
    }>(`/api/pages/${encodeURIComponent(slug)}`, { next: { revalidate: 60 } } as RequestInit),

  getTestimonials: (featuredOnly = false) =>
    requestJson<{ ok: true; count: number; data: Array<Record<string, unknown>> }>(
      `/api/testimonials${featuredOnly ? '?featured=true' : ''}`
    ),

  /** Dynamic Services (for /services and /services/[slug]) */
  getServices: (featuredOnly = false) =>
    requestJson<{ ok: true; count: number; data: ServiceDto[] }>(
      `/api/services${featuredOnly ? '?featured=true' : ''}`,
      { next: { revalidate: 60 } } as RequestInit
    ),

  getServiceBySlug: (slug: string) =>
    requestJson<{ ok: true; data: ServiceDto & { relatedServices: ServiceDto[] } }>(
      `/api/services/${encodeURIComponent(slug)}`,
      { next: { revalidate: 60 } } as RequestInit
    ),

  /** Dynamic Content (FAQs, Portfolio, Site Settings) */
  getFaqs: (homeOnly = false) =>
    requestJson<{ ok: true; count: number; data: Array<{ id: string; question: string; answer: string; category: string }> }>(
      `/api/faqs${homeOnly ? '?homeOnly=true' : ''}`
    ),

  getPortfolio: () =>
    requestJson<{ ok: true; count: number; data: Array<Record<string, unknown>> }>('/api/portfolio'),

  getSiteSettings: () =>
    requestJson<{ ok: true; data: Record<string, unknown> }>('/api/site-settings'),

  /** HAIDER AI Agent Endpoints (100% compatible with live tackle.fit HaiderChat widget) */
  getHaiderContext: () =>
    requestJson<{ ok: true; data: Record<string, unknown> }>('/api/haider/context'),

  getHaiderThread: () =>
    requestJson<{
      ok: true;
      sessionId?: string;
      messages: Array<{ id: string; role: string; content: string; createdAt: string }>;
    }>('/api/haider/chat', { credentials: 'include' }),

  sendHaiderMessage: (payload: {
    action?: 'send';
    sessionId?: string;
    message: string;
    language?: 'auto' | 'en' | 'ur' | 'roman-ur' | 'ar';
    visitor?: { name?: string; email?: string; whatsapp?: string };
  }) =>
    requestJson<{
      ok: true;
      sessionId: string;
      reply: string;
      provider: 'openai' | 'gemini' | 'groq';
      model: string;
      messages: Array<{ id: string; role: string; content: string; createdAt: string }>;
    }>('/api/haider/chat', {
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({ action: 'send', language: 'auto', ...payload }),
    }),

  captureHaiderLead: (payload: {
    type?: 'inquiry' | 'quote';
    sessionId?: string;
    fullName: string;
    businessName?: string;
    email: string;
    whatsapp: string;
    service?: string;
    serviceSlugs?: string[];
    budget?: string;
    timeline?: string;
    description: string;
  }) =>
    requestJson<{ ok: true; type: 'inquiry' | 'quote'; id: string; referenceCode?: string }>(
      '/api/haider/leads',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
};
