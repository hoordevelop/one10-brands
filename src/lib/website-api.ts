import "server-only";
import { cache } from "react";
import { defaultFaqs, type FaqItem } from "@/content/faq";
import { listServices, type Service } from "@/content/services";
import { PLACEHOLDER_EMAIL, PLACEHOLDER_WHATSAPP, siteDefaults } from "@/content/site";
import { processSteps as fallbackProcess, whyPoints as fallbackWhy, about } from "@/content/story";
import { serverApiOrigin } from "@/lib/api-origin";
import type { PublicContact, Testimonial } from "@/lib/content-store";
import { tackleFitApi, type ServiceDto } from "@/lib/tackle-fit-client";

export type PublicPortfolioItem = {
  id: string;
  title: string;
  summary: string;
  services: string;
  sample: boolean;
  imageId: string | null;
  imageUrl: string | null;
};

export type PublicPage = {
  slug: string;
  title: string;
  eyebrow: string;
  subtitle: string;
  paragraphs: string[];
  metaTitle: string;
  metaDescription: string;
};

export type SiteContent = {
  fromApi: boolean;
  services: Service[];
  featured: Service[];
  faqs: FaqItem[];
  homeFaqs: FaqItem[];
  portfolio: PublicPortfolioItem[];
  testimonials: Testimonial[];
  contact: PublicContact;
  why: { title: string; text: string }[];
  process: { n: string; title: string; text: string }[];
  hero: {
    eyebrow: string;
    headline: string;
    subtitle: string;
    primaryCtaLabel: string;
    primaryCtaHref: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
  };
  sections: {
    showHero: boolean;
    showServices: boolean;
    showWhyOne10: boolean;
    showProcess: boolean;
    showPortfolio: boolean;
    showTestimonials: boolean;
    showFaq: boolean;
    showQuoteCta: boolean;
  };
  announcement: { enabled: boolean; text: string; ctaLabel: string; ctaHref: string };
  maintenance: { on: boolean; message: string };
  analytics: { ga: string; gtm: string; pixel: string };
  seoDescription: string;
};

const fallbackHero: SiteContent["hero"] = {
  eyebrow: "Digital growth partner",
  headline: "WE BUILD BRANDS. WE CREATE GROWTH.",
  subtitle:
    "Your Digital Growth Partner. From powerful marketing campaigns to high-performing digital experiences, we help businesses grow, connect and succeed.",
  primaryCtaLabel: "Explore Our Services",
  primaryCtaHref: "/services",
  secondaryCtaLabel: "Let’s Talk",
  secondaryCtaHref: "/contact",
};

function text(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function record(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function digits(value: string) {
  return value.replace(/[^\d]/g, "");
}

function mapService(dto: ServiceDto): Service {
  return {
    slug: dto.slug as Service["slug"],
    name: dto.title,
    summary: dto.subtitle,
    outcome: dto.subtitle,
    intro: dto.intro,
    covers: (dto.covers ?? []).map((item) => ({ title: item, text: "" })),
    fit: dto.fitCriteria ?? [],
    method: (dto.processSteps ?? []).map((step) => ({ title: step.title, text: step.description })),
    seoDescription: dto.subtitle || dto.intro,
  };
}

function mapContact(value: unknown): PublicContact {
  const contact = record(value);
  const email = text(contact.email, siteDefaults.email);
  const whatsapp = digits(text(contact.whatsappNumber, siteDefaults.whatsappE164));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !email.toLowerCase().endsWith("@example.com");
  const whatsappOk = /^\d{8,15}$/.test(whatsapp) && !/^0+$/.test(whatsapp);
  const publishedEmail = emailOk ? email : siteDefaults.email;
  const publishedWhatsapp = whatsappOk ? whatsapp : siteDefaults.whatsappE164;
  const links = record(contact.socialLinks);
  const socials = [
    ["Instagram", links.instagram],
    ["Facebook", links.facebook],
    ["LinkedIn", links.linkedin],
    ["YouTube", links.youtube],
    ["X", links.x],
  ].flatMap(([label, href]) => {
    if (typeof href !== "string" || !href.startsWith("https://")) return [];
    return [{ label: String(label), href }];
  });
  return {
    email: publishedEmail,
    emailIsPlaceholder: publishedEmail === PLACEHOLDER_EMAIL || publishedEmail.toLowerCase().endsWith("@example.com"),
    whatsappE164: publishedWhatsapp,
    whatsappIsPlaceholder: publishedWhatsapp === PLACEHOLDER_WHATSAPP || /^0+$/.test(publishedWhatsapp),
    socials,
  };
}

function fallbackContent(): SiteContent {
  const services = listServices();
  return {
    fromApi: false,
    services,
    featured: services.slice(0, 4),
    faqs: defaultFaqs,
    homeFaqs: defaultFaqs.slice(0, 4),
    portfolio: [],
    testimonials: [],
    contact: {
      email: siteDefaults.email,
      emailIsPlaceholder: false,
      whatsappE164: siteDefaults.whatsappE164,
      whatsappIsPlaceholder: false,
      socials: [],
    },
    why: fallbackWhy.map((point) => ({ title: point.title, text: point.text })),
    process: fallbackProcess.map((step) => ({ n: step.n, title: step.title, text: step.text })),
    hero: fallbackHero,
    sections: {
      showHero: true,
      showServices: true,
      showWhyOne10: true,
      showProcess: true,
      showPortfolio: true,
      showTestimonials: false,
      showFaq: true,
      showQuoteCta: true,
    },
    announcement: { enabled: false, text: "", ctaLabel: "", ctaHref: "/contact" },
    maintenance: { on: false, message: "" },
    analytics: { ga: "", gtm: "", pixel: "" },
    seoDescription: about.lede,
  };
}

export const getSiteContent = cache(async (): Promise<SiteContent> => {
  try {
    const [bootstrap, faqs, portfolio] = await Promise.all([
      tackleFitApi.getWebsiteBootstrap(),
      tackleFitApi.getFaqs(false),
      tackleFitApi.getPortfolio(),
    ]);
    if (!bootstrap.ok || bootstrap.services.length === 0) return fallbackContent();
    const controls = record(bootstrap.controls);
    const hero = record(controls.hero);
    const sections = record(controls.sections);
    const announcement = record(controls.announcementBar);
    const analytics = record(controls.analytics);
    const seo = record(controls.seo);
    const flag = (key: string, fallback: boolean) => (typeof sections[key] === "boolean" ? Boolean(sections[key]) : fallback);
    const services = bootstrap.services.map(mapService);
    const featuredSource = bootstrap.featuredServices?.length ? bootstrap.featuredServices : bootstrap.services.slice(0, 4);
    const faqItems = (faqs.data ?? []).map((item) => ({ id: item.id, question: item.question, answer: item.answer }));
    const homeFaqs = (bootstrap.homeFaqs ?? []).map((item) => ({ id: item.id, question: item.question, answer: item.answer }));
    const items = (portfolio.data ?? []).map((item) => {
      const row = record(item);
      const slugs = Array.isArray(row.serviceSlugs) ? row.serviceSlugs.filter((slug) => typeof slug === "string") : [];
      return {
        id: text(row.id, text(row.slug, text(row.title))),
        title: text(row.title),
        summary: text(row.summary),
        services: slugs.join(", "),
        sample: false,
        imageId: null,
        imageUrl: text(row.imageUrl) || null,
      };
    });
    const testimonials = (bootstrap.testimonials ?? []).map((item) => {
      const row = record(item);
      const name = text(row.clientName);
      const company = text(row.companyName);
      return {
        id: text(row.id, name),
        quote: text(row.quote),
        attribution: [name, company].filter(Boolean).join(", "),
        role: text(row.role),
      };
    }).filter((item) => item.quote);
    return {
      fromApi: true,
      services,
      featured: featuredSource.map(mapService),
      faqs: faqItems.length ? faqItems : homeFaqs,
      homeFaqs: homeFaqs.length ? homeFaqs : faqItems.slice(0, 4),
      portfolio: items.filter((item) => item.title),
      testimonials,
      contact: mapContact(bootstrap.contact),
      why: (Array.isArray(bootstrap.whyOne10) ? bootstrap.whyOne10 : []).map((point) => ({
        title: point.title,
        text: point.description,
      })),
      process: (Array.isArray(bootstrap.process) ? bootstrap.process : []).map((step) => ({
        n: step.step,
        title: step.title,
        text: step.description ?? "",
      })),
      hero: {
        eyebrow: text(hero.eyebrow, fallbackHero.eyebrow),
        headline: text(hero.headline, fallbackHero.headline),
        subtitle: text(hero.subtitle, fallbackHero.subtitle),
        primaryCtaLabel: text(hero.primaryCtaLabel, fallbackHero.primaryCtaLabel),
        primaryCtaHref: text(hero.primaryCtaHref, fallbackHero.primaryCtaHref),
        secondaryCtaLabel: text(hero.secondaryCtaLabel, fallbackHero.secondaryCtaLabel),
        secondaryCtaHref: text(hero.secondaryCtaHref, fallbackHero.secondaryCtaHref),
      },
      sections: {
        showHero: flag("showHero", true),
        showServices: flag("showServices", true),
        showWhyOne10: flag("showWhyOne10", true),
        showProcess: flag("showProcess", true),
        showPortfolio: flag("showPortfolio", true),
        showTestimonials: flag("showTestimonials", false),
        showFaq: flag("showFaq", true),
        showQuoteCta: flag("showQuoteCta", true),
      },
      announcement: {
        enabled: announcement.enabled === true && Boolean(text(announcement.text)),
        text: text(announcement.text),
        ctaLabel: text(announcement.ctaLabel),
        ctaHref: text(announcement.ctaHref, "/contact"),
      },
      maintenance: {
        on: controls.maintenanceMode === true,
        message: text(controls.maintenanceMessage),
      },
      analytics: {
        ga: text(analytics.googleAnalyticsId),
        gtm: text(analytics.googleTagManagerId),
        pixel: text(analytics.metaPixelId),
      },
      seoDescription: text(seo.defaultDescription, about.lede),
    };
  } catch {
    return fallbackContent();
  }
});

export async function getPublicServices() {
  const site = await getSiteContent();
  return site.services;
}

export async function getPublicService(slug: string) {
  const services = await getPublicServices();
  return services.find((service) => service.slug === slug) ?? null;
}

export const getPublishedPage = cache(async (slug: string): Promise<PublicPage | null> => {
  try {
    const result = await tackleFitApi.getPageBySlug(slug);
    const page = result.data;
    if (!page?.body?.trim()) return null;
    const paragraphs = page.body
      .split(/\n\s*\n/)
      .map((part) => part.trim())
      .filter(Boolean);
    return {
      slug: page.slug,
      title: page.title,
      eyebrow: page.eyebrow?.trim() || "",
      subtitle: page.subtitle?.trim() || "",
      paragraphs: paragraphs.length ? paragraphs : [page.body.trim()],
      metaTitle: page.metaTitle?.trim() || page.title,
      metaDescription: page.metaDescription?.trim() || page.subtitle?.trim() || page.body.trim().slice(0, 180),
    };
  } catch {
    return null;
  }
});

export function apiOriginForLogs() {
  return serverApiOrigin();
}
