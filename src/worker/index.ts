import {Hono} from 'hono';
import {securityHeadersMiddleware} from './middleware/securityHeaders';
import {adminRoutes} from './routes/admin';
import {enquiryRoutes} from './routes/enquiries';
import {publicRoutes} from './routes/public';
import {registrationRoutes} from './routes/registrations';
import {seoRoutes} from './routes/seo';
import {runScheduledReminders} from './services/reminders';
import type {AppVariables, WorkerEnv} from './types';

export const app = new Hono<{Bindings: WorkerEnv; Variables: AppVariables}>();

app.use('*', securityHeadersMiddleware);

app.get('/api/health', (c) => {
  return c.json({ok: true, service: 'li-sir-classroom'});
});

app.route('/api', publicRoutes);
app.route('/api', registrationRoutes);
app.route('/api', enquiryRoutes);
app.route('/api/admin', adminRoutes);
app.route('/', seoRoutes);

// Static Assets SPA fallback when running on Cloudflare Workers
app.all('*', async (c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({error: 'not_found'}, 404);
  }
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.text('Not Found', 404);
});

const workerHandler: ExportedHandler<WorkerEnv> = {
  fetch(request, env, ctx) {
    return app.fetch(request, env, ctx);
  },
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(runScheduledReminders(env.DB, env));
  },
};

export default workerHandler;
