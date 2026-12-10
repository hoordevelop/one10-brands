import rateLimit from 'express-rate-limit';

const isTest = () => process.env.NODE_ENV === 'test';

export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isTest() ? 5000 : 300),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    ok: false,
    code: 'RATE_LIMITED',
    error: 'Too many requests. Please slow down and try again shortly.',
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isTest() ? 500 : 15),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    ok: false,
    code: 'AUTH_RATE_LIMITED',
    error: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

export const submissionRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isTest() ? 500 : 20),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    ok: false,
    code: 'SUBMISSION_RATE_LIMITED',
    error: 'Too many form submissions from this address. Please try again later.',
  },
});

export const aiChatRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: () => (isTest() ? 500 : 40),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    ok: false,
    code: 'rate_limited',
    error: 'Too many messages. Please wait a few minutes.',
  },
});
