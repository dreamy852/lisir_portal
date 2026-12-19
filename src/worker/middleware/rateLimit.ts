import type {MiddlewareHandler} from 'hono';
import type {AppVariables, WorkerEnv} from '../types';

interface Bucket {
  timestamps: number[];
}

const ipBuckets = new Map<string, Bucket>();

export function getClientIp(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}

export function createRateLimitMiddleware(
  keyPrefix: string,
  maxRequests: number,
  windowMs: number,
): MiddlewareHandler<{Bindings: WorkerEnv; Variables: AppVariables}> {
  return async (c, next) => {
    const ip = getClientIp(c.req.raw);
    c.set('clientIp', ip);
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const bucket = ipBuckets.get(key) ?? {timestamps: []};
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

    if (bucket.timestamps.length >= maxRequests) {
      return c.json(
        {
          error: 'rate_limit_exceeded',
          message: 'Too many requests. Please wait a moment before trying again.',
        },
        429,
      );
    }

    bucket.timestamps.push(now);
    ipBuckets.set(key, bucket);
    await next();
  };
}
