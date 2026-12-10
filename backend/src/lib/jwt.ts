import jwt, { SignOptions } from 'jsonwebtoken';
import { AdminRole } from '@prisma/client';
import { getEnv } from '../config/env';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
  type: 'access';
}

export function signAccessToken(user: {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
}): string {
  const env = getEnv();
  const payload: AccessTokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    type: 'access',
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'tackle-fit-api',
    audience: 'tackle-fit-admin',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const env = getEnv();
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'tackle-fit-api',
    audience: 'tackle-fit-admin',
  });

  if (typeof decoded === 'string' || decoded.type !== 'access' || !decoded.sub) {
    throw new Error('Invalid token payload');
  }

  return decoded as AccessTokenPayload;
}
