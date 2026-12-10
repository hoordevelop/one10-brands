import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_BASE_URL: z.string().url().default('http://localhost:4000'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CORS_ORIGINS: z
    .string()
    .default('https://tackle.fit,https://www.tackle.fit,http://localhost:3000,http://localhost:4000'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  IP_HASH_SALT: z.string().min(8).default('one10-default-ip-hash-salt-change-me'),
  RESEND_API_KEY: z.string().optional().default(''),
  NOTIFICATION_FROM_EMAIL: z.string().default('One10 Brands <noreply@tackle.fit>'),
  NOTIFICATION_TO_EMAIL: z.string().default('Messamrizvi10@gmail.com'),
  AI_PROVIDER: z.enum(['auto', 'openai', 'gemini', 'groq']).default('auto'),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  GROQ_API_KEY: z.string().optional().default(''),
  GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
  HAIDER_SERVICE_KEY: z.string().optional().default(''),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(): AppEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const data = parsed.data;
  if (data.NODE_ENV === 'production') {
    if (
      data.JWT_ACCESS_SECRET.includes('change-me') ||
      data.JWT_REFRESH_SECRET.includes('change-me') ||
      data.JWT_ACCESS_SECRET.length < 32 ||
      data.JWT_REFRESH_SECRET.length < 32
    ) {
      throw new Error(
        'Production requires strong JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (min 32 chars, no default placeholders).'
      );
    }
  }

  return data;
}

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (!cachedEnv) {
    cachedEnv = loadEnv();
  }
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}

export function getAllowedOrigins(): string[] {
  return getEnv()
    .CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}
