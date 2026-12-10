import { z } from 'zod';

const processStepSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(500),
});

export const createServiceSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase letters, numbers, and hyphens.'),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().min(5).max(240),
  intro: z.string().trim().min(10).max(2000),
  covers: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
  processSteps: z.array(processStepSchema).min(1).max(10),
  fitCriteria: z.array(z.string().trim().min(3).max(240)).min(1).max(10),
  relatedSlugs: z.array(z.string().trim().min(2).max(80)).max(6).default([]),
  startingPrice: z.string().trim().max(80).nullable().optional(),
  pricingNote: z.string().trim().max(300).nullable().optional(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const updateServiceSchema = createServiceSchema.partial();
