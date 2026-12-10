import { z } from 'zod';

export const upsertPageSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain lowercase letters, numbers, and hyphens.'),
  title: z.string().trim().min(2).max(160),
  eyebrow: z.string().trim().max(80).nullable().optional(),
  subtitle: z.string().trim().max(300).nullable().optional(),
  body: z.string().trim().min(10).max(30000),
  sections: z.unknown().nullable().optional(),
  metaTitle: z.string().trim().max(160).nullable().optional(),
  metaDescription: z.string().trim().max(320).nullable().optional(),
  ogImageUrl: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .refine((v) => !v || /^https?:\/\/.+/i.test(v), 'OG image URL must start with http:// or https://'),
  isPublished: z.boolean().default(true),
});

export const updatePageSchema = upsertPageSchema.partial();

export const createTestimonialSchema = z.object({
  clientName: z.string().trim().min(2).max(120),
  role: z.string().trim().max(100).nullable().optional(),
  companyName: z.string().trim().max(120).nullable().optional(),
  quote: z.string().trim().min(10).max(1500),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  serviceSlug: z.string().trim().max(80).nullable().optional(),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .refine((v) => !v || /^https?:\/\/.+/i.test(v), 'Avatar URL must start with http:// or https://'),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true),
});

export const updateTestimonialSchema = createTestimonialSchema.partial();

export const updateWebsiteControlsSchema = z.object({
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().trim().max(400).optional(),
  announcementBar: z
    .object({
      enabled: z.boolean(),
      text: z.string().trim().max(240),
      ctaLabel: z.string().trim().max(40).optional().default(''),
      ctaHref: z.string().trim().max(240).optional().default('/contact'),
    })
    .optional(),
  hero: z
    .object({
      eyebrow: z.string().trim().max(80).optional(),
      headline: z.string().trim().min(3).max(180).optional(),
      subtitle: z.string().trim().max(400).optional(),
      primaryCtaLabel: z.string().trim().max(60).optional(),
      primaryCtaHref: z.string().trim().max(200).optional(),
      secondaryCtaLabel: z.string().trim().max(60).optional(),
      secondaryCtaHref: z.string().trim().max(200).optional(),
    })
    .optional(),
  sections: z
    .object({
      showHero: z.boolean().optional(),
      showServices: z.boolean().optional(),
      showWhyOne10: z.boolean().optional(),
      showProcess: z.boolean().optional(),
      showPortfolio: z.boolean().optional(),
      showTestimonials: z.boolean().optional(),
      showFaq: z.boolean().optional(),
      showQuoteCta: z.boolean().optional(),
    })
    .optional(),
  seo: z
    .object({
      defaultTitle: z.string().trim().max(160).optional(),
      defaultDescription: z.string().trim().max(320).optional(),
      ogImageUrl: z.string().trim().max(500).optional(),
    })
    .optional(),
  analytics: z
    .object({
      googleAnalyticsId: z.string().trim().max(60).optional(),
      googleTagManagerId: z.string().trim().max(60).optional(),
      metaPixelId: z.string().trim().max(60).optional(),
    })
    .optional(),
  contact: z
    .object({
      email: z.string().trim().email().max(160).optional(),
      whatsappNumber: z.string().trim().max(30).optional(),
      whatsappUrl: z.string().trim().max(240).optional(),
      socialLinks: z
        .object({
          instagram: z.string().trim().max(300).optional(),
          facebook: z.string().trim().max(300).optional(),
          linkedin: z.string().trim().max(300).optional(),
          youtube: z.string().trim().max(300).optional(),
        })
        .optional(),
    })
    .optional(),
});
