import { z } from 'zod';

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

export const createQuoteRequestSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  businessName: z.string().trim().min(2, 'Business name is required.').max(120),
  email: z.string().trim().email('Please provide a valid email address.').max(160),
  whatsapp: z
    .string()
    .trim()
    .min(7, 'Please enter a valid WhatsApp number with country code.')
    .max(30)
    .regex(/^[+0-9()\-\s]+$/, 'WhatsApp number contains invalid characters.'),
  websiteUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine((v) => !v || /^https?:\/\/.+/i.test(v), 'Website URL must start with http:// or https://'),
  serviceSlugs: z
    .array(z.string().trim().min(2).max(100))
    .min(1, 'Select at least one service for your quote.')
    .max(12),
  projectScope: z
    .string()
    .trim()
    .min(15, 'Please describe your project scope in at least 15 characters.')
    .max(5000),
  budgetRange: optionalTrimmed(80),
  timeline: optionalTrimmed(80),
  additionalNotes: optionalTrimmed(2000),
  website: z.string().max(200).optional().default(''),
  challengeId: z.string().uuid('Invalid challenge token.').optional(),
});

export const updateQuoteRequestSchema = z.object({
  status: z.enum(['NEW', 'REVIEWING', 'QUOTED', 'ACCEPTED', 'DECLINED', 'ARCHIVED']).optional(),
  quotedAmount: z.coerce.number().min(0).max(999999999).nullable().optional(),
  currency: z.string().trim().min(3).max(6).toUpperCase().optional(),
  internalNotes: z.string().max(5000).nullable().optional(),
});

export const listQuotesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['NEW', 'REVIEWING', 'QUOTED', 'ACCEPTED', 'DECLINED', 'ARCHIVED']).optional(),
  source: z
    .enum(['WEBSITE_CONTACT', 'WEBSITE_QUOTE', 'HAIDER_AI', 'ADMIN_MANUAL', 'EXTERNAL_API'])
    .optional(),
  search: z.string().trim().max(120).optional(),
});
