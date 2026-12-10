import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(8, 'Current password is required.'),
  newPassword: z
    .string()
    .min(10, 'New password must be at least 10 characters.')
    .max(128)
    .regex(/[A-Z]/, 'New password must include an uppercase letter.')
    .regex(/[a-z]/, 'New password must include a lowercase letter.')
    .regex(/[0-9]/, 'New password must include a number.'),
});

export const createAdminUserSchema = z.object({
  email: z.string().trim().email().max(160),
  name: z.string().trim().min(2).max(100),
  password: z.string().min(10).max(128),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'EDITOR']).default('ADMIN'),
});

export const createApiKeySchema = z.object({
  name: z.string().trim().min(2, 'API key name is required.').max(80),
  scopes: z
    .array(z.enum(['haider:read', 'haider:write', 'public:read', '*']))
    .min(1, 'At least one scope is required.')
    .default(['haider:read', 'haider:write']),
  expiresInDays: z.coerce.number().int().min(1).max(3650).optional(),
});
