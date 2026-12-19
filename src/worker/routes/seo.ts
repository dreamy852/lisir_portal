import {Hono} from 'hono';
import type {AppVariables, WorkerEnv} from '../types';

export const seoRoutes = new Hono<{Bindings: WorkerEnv; Variables: AppVariables}>();

seoRoutes.get('/robots.txt', (c) => {
  const baseUrl = (c.env.APP_URL || new URL(c.req.url).origin).replace(/\/+$/, '');
  const content = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    'Disallow: /registration-status',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');
  return new Response(content, {
    status: 200,
    headers: {'Content-Type': 'text/plain; charset=utf-8'},
  });
});

seoRoutes.get('/sitemap.xml', async (c) => {
  const baseUrl = (c.env.APP_URL || new URL(c.req.url).origin).replace(/\/+$/, '');
  const staticPaths = ['/', '/about', '/philosophy', '/courses', '/calendar', '/faq', '/contact', '/privacy'];

  const courses = await c.env.DB.prepare(
    `SELECT slug, updated_at FROM courses WHERE is_published = 1 AND is_archived = 0`,
  ).all<{slug: string; updated_at: string}>();

  const urls = [
    ...staticPaths.map((p) => ({
      loc: `${baseUrl}${p}`,
      lastmod: new Date().toISOString().slice(0, 10),
    })),
    ...(courses.results ?? []).map((course) => ({
      loc: `${baseUrl}/courses/${encodeURIComponent(course.slug)}`,
      lastmod: (course.updated_at || new Date().toISOString()).slice(0, 10),
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`;

  return new Response(xml, {
    status: 200,
    headers: {'Content-Type': 'application/xml; charset=utf-8'},
  });
});
