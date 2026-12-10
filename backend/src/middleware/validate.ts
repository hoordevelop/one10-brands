import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { AppError, formatZodErrors } from './errorHandler';

type Target = 'body' | 'query' | 'params';

export function validate<T>(schema: ZodSchema<T>, target: Target = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      next(
        new AppError(
          400,
          'Validation failed. Please check the submitted fields.',
          'VALIDATION_ERROR',
          formatZodErrors(parsed.error)
        )
      );
      return;
    }
    (req as unknown as Record<Target, unknown>)[target] = parsed.data;
    next();
  };
}
