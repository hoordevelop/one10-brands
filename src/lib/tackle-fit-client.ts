/**
 * Typed client for the One10 Brands API.
 * Server calls use BACKEND_API_URL. Browser calls stay on this site (`/api/...`),
 * which Next proxies, so /api/haider/* is never sent to the API host.
 */

import { serverApiOrigin } from "@/lib/api-origin";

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

function resolveApiBase() {
  if (typeof window === "undefined") return serverApiOrigin();
  const pub = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
  return pub;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${resolveApiBase()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw Object.assign(new Error(data?.error || "API request failed"), {
      status: res.status,
      code: data?.code,
      fieldErrors: data?.fieldErrors,
    });
  }
  return data as T;
}

export const tackleFitApi = {
  createContactChallenge: (purpose: "contact" | "quote" = "contact") =>
    requestJson<{ ok: true; challengeId: string; expiresAt: string }>("/api/contact/challenge", {
      method: "POST",
      body: JSON.stringify({ purpose }),
    }),

  submitContactInquiry: (payload: ContactSubmissionPayload) =>
    requestJson<{
      ok: true;
      id: string;
      email: "sent" | "failed" | "not_configured";
    }>("/api/contact", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  submitQuoteRequest: (payload: QuoteSubmissionPayload) =>
    requestJson<{
      ok: true;
      id: string;
      referenceCode: string;
      email: "sent" | "failed" | "not_configured";
    }>("/api/quotes", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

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
    }>("/api/website/bootstrap", { next: { revalidate: 30 } } as RequestInit),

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
      `/api/testimonials${featuredOnly ? "?featured=true" : ""}`,
    ),

  getServices: (featuredOnly = false) =>
    requestJson<{ ok: true; count: number; data: ServiceDto[] }>(
      `/api/services${featuredOnly ? "?featured=true" : ""}`,
      { next: { revalidate: 60 } } as RequestInit,
    ),

  getServiceBySlug: (slug: string) =>
    requestJson<{ ok: true; data: ServiceDto & { relatedServices: ServiceDto[] } }>(
      `/api/services/${encodeURIComponent(slug)}`,
      { next: { revalidate: 60 } } as RequestInit,
    ),

  getFaqs: (homeOnly = false) =>
    requestJson<{ ok: true; count: number; data: Array<{ id: string; question: string; answer: string; category: string }> }>(
      `/api/faqs${homeOnly ? "?homeOnly=true" : ""}`,
    ),

  getPortfolio: () =>
    requestJson<{ ok: true; count: number; data: Array<Record<string, unknown>> }>("/api/portfolio"),

  getSiteSettings: () => requestJson<{ ok: true; data: Record<string, unknown> }>("/api/site-settings"),
};
