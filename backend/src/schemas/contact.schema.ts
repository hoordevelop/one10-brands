import { z } from 'zod';

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

export const contactChallengeSchema = z.object({
  purpose: z.enum(['contact', 'quote']).optional().default('contact'),
});

export const createContactInquirySchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  businessName: z.string().trim().min(2, 'Business name is required.').max(120),
  email: z.string().trim().email('Please provide a valid email address.').max(160),
  whatsapp: z
    .string()
    .trim()
    .min(7, 'Please enter a valid WhatsApp number with country code.')
    .max(30)
    .regex(/^[+0-9()\-\s]+$/, 'WhatsApp number contains invalid characters.'),
  service: z.string().trim().min(2, 'Please select a service.').max(100),
  budget: optionalTrimmed(80),
  description: z
    .string()
    .trim()
    .min(20, 'Please describe your requirements in at least 20 characters.')
    .max(4000, 'Description must be 4000 characters or fewer.'),
  website: z.string().max(200).optional().default(''),
  challengeId: z.string().uuid('Invalid anti-spam challenge token.').optional(),
});

export const updateInquirySchema = z.object({
  status: z
    .enum(['NEW', 'CONTACTED', 'IN_PROGRESS', 'QUALIFIED', 'CLOSED', 'SPAM', 'ARCHIVED'])
    .optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  internalNotes: z.string().max(5000).nullable().optional(),
  assignedToId: z.string().uuid().nullable().optional(),
});

export const listInquiriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z
    .enum(['NEW', 'CONTACTED', 'IN_PROGRESS', 'QUALIFIED', 'CLOSED', 'SPAM', 'ARCHIVED'])
    .optional(),
  source: z
    .enum(['WEBSITE_CONTACT', 'WEBSITE_QUOTE', 'HAIDER_AI', 'ADMIN_MANUAL', 'EXTERNAL_API'])
    .optional(),
  service: z.string().trim().optional(),
  search: z.string().trim().max(120).optional(),
});
