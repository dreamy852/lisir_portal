import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import {createServer as createViteServer} from 'vite';
import {app as workerApp} from '../src/worker/index';
import type {WorkerEnv} from '../src/worker/types';
import {createLocalD1Database} from './d1-sqlite-shim';
import {createLocalR2Bucket} from './r2-local-shim';

dotenv.config();

async function bootstrapLocalServer() {
  const rootDir = process.cwd();
  const dbDir = path.join(rootDir, '.local-db');
  const r2Dir = path.join(rootDir, '.local-r2');
  fs.mkdirSync(dbDir, {recursive: true});
  fs.mkdirSync(r2Dir, {recursive: true});

  const {d1, sqlite} = createLocalD1Database(path.join(dbDir, 'li-sir-classroom.sqlite'));
  const r2 = createLocalR2Bucket(r2Dir);

  // Run D1 SQL migrations idempotently
  const migrationsDir = path.join(rootDir, 'migrations');
  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of migrationFiles) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    sqlite.exec(sql);
  }

  const localEnv: WorkerEnv = {
    DB: d1,
    R2: r2,
    ENVIRONMENT: process.env.ENVIRONMENT || 'development',
    APP_URL: process.env.APP_URL || 'http://localhost:3000',
    DEFAULT_TIMEZONE: 'Asia/Hong_Kong',
    CF_ACCESS_TEAM_DOMAIN: process.env.CF_ACCESS_TEAM_DOMAIN,
    CF_ACCESS_AUD: process.env.CF_ACCESS_AUD,
    ADMIN_ALLOWED_EMAILS: process.env.ADMIN_ALLOWED_EMAILS,
    ADMIN_DEV_PASSCODE: process.env.ADMIN_DEV_PASSCODE,
    DEV_SESSION_SECRET: process.env.DEV_SESSION_SECRET,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
    EMAIL_PROVIDER: process.env.EMAIL_PROVIDER,
    EMAIL_FROM_ADDRESS: process.env.EMAIL_FROM_ADDRESS,
    EMAIL_FROM_NAME: process.env.EMAIL_FROM_NAME || 'Li Sir Classroom 李Sir教室',
    EMAIL_API_TOKEN: process.env.EMAIL_API_TOKEN,
    OWNER_NOTIFICATION_EMAIL: process.env.OWNER_NOTIFICATION_EMAIL,
  };

  const vite = await createViteServer({
    server: {middlewareMode: true},
    appType: 'spa',
  });

  const server = http.createServer(async (req, res) => {
    const reqUrl = req.url || '/';
    const pathname = reqUrl.split('?')[0];

    // Forward Worker routes (/api/*, /sitemap.xml, /robots.txt) directly to Hono Worker
    if (
      pathname.startsWith('/api/') ||
      pathname === '/sitemap.xml' ||
      pathname === '/robots.txt'
    ) {
      try {
        const origin = `http://${req.headers.host || 'localhost:3000'}`;
        const fullUrl = new URL(reqUrl, origin);
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        const bodyBuf = chunks.length > 0 ? Buffer.concat(chunks) : undefined;

        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (v === undefined) continue;
          if (Array.isArray(v)) {
            for (const item of v) headers.append(k, item);
          } else {
            headers.set(k, v);
          }
        }

        const webReq = new Request(fullUrl.toString(), {
          method: req.method,
          headers,
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : bodyBuf,
        });

        const execCtx = {
          waitUntil(p: Promise<unknown>) {
            void p;
          },
          passThroughOnException() {},
        } as ExecutionContext;

        const webResp = await workerApp.fetch(webReq, localEnv, execCtx);
        res.statusCode = webResp.status;
        webResp.headers.forEach((value, key) => {
          res.setHeader(key, value);
        });
        const respBuf = Buffer.from(await webResp.arrayBuffer());
        res.end(respBuf);
      } catch (err) {
        console.error('Local Worker adapter error:', err);
        res.statusCode = 500;
        res.end('Internal Server Error');
      }
      return;
    }

    // Otherwise hand off to Vite SPA dev middleware
    vite.middlewares(req, res, () => {
      res.statusCode = 404;
      res.end('Not found');
    });
  });

  const port = 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Li Sir Classroom dev server listening on http://0.0.0.0:${port}`);
  });
}

bootstrapLocalServer().catch((err) => {
  console.error(err);
  process.exit(1);
});
