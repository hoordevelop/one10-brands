import crypto from 'crypto';
import { getEnv } from '../config/env';

export function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function hashIp(ip: string | undefined): string | null {
  if (!ip) return null;
  const normalized = ip.trim();
  if (!normalized) return null;
  return crypto
    .createHmac('sha256', getEnv().IP_HASH_SALT)
    .update(normalized)
    .digest('hex');
}

export function generateOpaqueToken(bytes = 40): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function generateApiKey(): { rawKey: string; keyPrefix: string; keyHash: string } {
  const randomPart = crypto.randomBytes(24).toString('hex');
  const rawKey = `one10_live_${randomPart}`;
  const keyPrefix = rawKey.slice(0, 18);
  const keyHash = sha256(rawKey);
  return { rawKey, keyPrefix, keyHash };
}

export function generateQuoteReference(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `QTE-${year}-${suffix}`;
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
