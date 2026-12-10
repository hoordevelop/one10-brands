import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly fieldErrors?: Record<string, string>;

  constructor(
    statusCode: number,
    message: string,
    code = 'APP_ERROR',
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function formatZodErrors(err: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : 'body';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    ok: false,
    code: 'NOT_FOUND',
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      ok: false,
      code: err.code,
      error: err.message,
      ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      ok: false,
      code: 'VALIDATION_ERROR',
      error: 'Validation failed. Please check the highlighted fields.',
      fieldErrors: formatZodErrors(err),
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      ok: false,
      code: 'INVALID_JSON',
      error: 'Request body contains invalid JSON.',
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const fields = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'unique field';
      res.status(409).json({
        ok: false,
        code: 'CONFLICT',
        error: `A record with this ${fields} already exists.`,
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        ok: false,
        code: 'NOT_FOUND',
        error: 'The requested record does not exist.',
      });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({
        ok: false,
        code: 'INVALID_REFERENCE',
        error: 'Invalid related resource reference.',
      });
      return;
    }
  }

  const customErr = err as Error & { statusCode?: number; code?: string };
  if (customErr && typeof customErr.statusCode === 'number') {
    res.status(customErr.statusCode).json({
      ok: false,
      code: customErr.code || 'ERROR',
      error: customErr.message || 'Request failed.',
    });
    return;
  }

  console.error('[Unhandled Error]', err);
  res.status(500).json({
    ok: false,
    code: 'INTERNAL_SERVER_ERROR',
    error:
      process.env.NODE_ENV === 'production'
        ? 'An unexpected server error occurred.'
        : err instanceof Error
          ? err.message
          : 'Internal server error',
  });
}
