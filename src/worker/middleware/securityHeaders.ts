import type {MiddlewareHandler} from 'hono';
import type {AppVariables, WorkerEnv} from '../types';

export const securityHeadersMiddleware: MiddlewareHandler<{
  Bindings: WorkerEnv;
  Variables: AppVariables;
}> = async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  c.header('X-XSS-Protection', '0');

  // Avoid caching sensitive API responses unless explicitly public media
  if (c.req.path.startsWith('/api/admin') || c.req.path.startsWith('/api/registrations')) {
    c.header('Cache-Control', 'private, no-store');
  }
};
