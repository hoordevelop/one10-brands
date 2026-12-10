import { z } from 'zod';

export const haiderChatSchema = z.object({
  action: z.enum(['send']).optional().default('send'),
  sessionId: z.string().uuid().optional(),
  message: z.string().trim().min(1, 'Message cannot be empty.').max(2000),
  language: z.enum(['auto', 'en', 'ur', 'roman-ur', 'ar']).default('auto'),
  visitor: z
    .object({
      name: z.string().trim().max(120).optional(),
      email: z.string().trim().email().max(160).optional(),
      whatsapp: z.string().trim().max(30).optional(),
    })
    .optional(),
});

export const haiderLeadSchema = z.object({
  type: z.enum(['inquiry', 'quote']).default('inquiry'),
  sessionId: z.string().uuid().optional(),
  fullName: z.string().trim().min(2).max(120),
  businessName: z.string().trim().min(1).max(120).default('Not specified'),
  email: z.string().trim().email().max(160),
  whatsapp: z
    .string()
    .trim()
    .min(7)
    .max(30)
    .regex(/^[+0-9()\-\s]+$/, 'WhatsApp number contains invalid characters.'),
  service: z.string().trim().min(2).max(100).optional(),
  serviceSlugs: z.array(z.string().trim().min(2).max(100)).max(12).optional(),
  budget: z.string().trim().max(80).optional(),
  timeline: z.string().trim().max(80).optional(),
  description: z.string().trim().min(10).max(4000),
});
