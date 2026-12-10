import { z } from 'zod';

export const createFaqSchema = z.object({
  question: z.string().trim().min(5).max(300),
  answer: z.string().trim().min(5).max(3000),
  category: z.string().trim().min(2).max(60).default('general'),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
  showOnHome: z.boolean().default(false),
  isPublished: z.boolean().default(true),
});

export const updateFaqSchema = createFaqSchema.partial();

export const createPortfolioSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase letters, numbers, and hyphens.'),
  title: z.string().trim().min(2).max(140),
  clientName: z.string().trim().max(120).nullable().optional(),
  industry: z.string().trim().max(100).nullable().optional(),
  serviceSlugs: z.array(z.string().trim().min(2).max(80)).default([]),
  summary: z.string().trim().min(10).max(1500),
  challenge: z.string().trim().max(2000).nullable().optional(),
  solution: z.string().trim().max(2000).nullable().optional(),
  results: z.array(z.string().trim().min(2).max(200)).max(10).default([]),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .refine((v) => !v || /^https?:\/\/.+/i.test(v), 'Image URL must be http:// or https://'),
  projectUrl: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .refine((v) => !v || /^https?:\/\/.+/i.test(v), 'Project URL must be http:// or https://'),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true),
});

export const updatePortfolioSchema = createPortfolioSchema.partial();

export const upsertSiteSettingSchema = z.object({
  value: z.unknown(),
  group: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(300).optional(),
});
