import fs from 'node:fs';
import path from 'node:path';
import {createLocalD1Database} from '../../dev/d1-sqlite-shim';
import {createLocalR2Bucket} from '../../dev/r2-local-shim';
import {app as workerApp} from '../../src/worker/index';
import type {WorkerEnv} from '../../src/worker/types';

export function createTestHarness(envOverrides: Partial<WorkerEnv> = {}) {
  const {d1, sqlite} = createLocalD1Database(':memory:');
  const r2 = createLocalR2Bucket();

  const migrationsDir = path.resolve(process.cwd(), 'migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    sqlite.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
  }

  const env: WorkerEnv = {
    DB: d1,
    R2: r2,
    ENVIRONMENT: 'development',
    APP_URL: 'https://lisirclassroom.example.com',
    ADMIN_DEV_PASSCODE: 'TestOwnerPass!2026',
    ADMIN_ALLOWED_EMAILS: 'owner@lisirclassroom.example.com',
    ...envOverrides,
  };

  const execCtx = {
    waitUntil(p: Promise<unknown>) {
      void p;
    },
    passThroughOnException() {},
  } as ExecutionContext;

  const request = (urlPath: string, init?: RequestInit) => {
    const req = new Request(`https://lisirclassroom.example.com${urlPath}`, init);
    return workerApp.fetch(req, env, execCtx);
  };

  const loginAsDevAdmin = async (): Promise<string> => {
    const resp = await request('/api/admin/auth/dev-login', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({passcode: env.ADMIN_DEV_PASSCODE}),
    });
    const body = (await resp.json()) as {token: string};
    return body.token;
  };

  return {env, sqlite, request, loginAsDevAdmin};
}
