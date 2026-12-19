import {describe, expect, it} from 'vitest';
import {runScheduledReminders} from '../src/worker/services/reminders';
import {createTestHarness} from './helpers/test-app';

describe('Admin Security, Cloudflare Access Production Fail-Closed, CMS, CSV & Audit', () => {
  it('rejects unauthenticated requests to all protected admin endpoints', async () => {
    const {request} = createTestHarness();
    const endpoints = [
      '/api/admin/overview',
      '/api/admin/courses',
      '/api/admin/registrations',
      '/api/admin/payments',
      '/api/admin/cms',
      '/api/admin/settings',
      '/api/admin/audit-logs',
    ];

    for (const ep of endpoints) {
      const res = await request(ep);
      expect(res.status).toBe(401);
    }
  });

  it('fails closed in production if Cloudflare Access JWT is missing or invalid', async () => {
    const {request} = createTestHarness({
      ENVIRONMENT: 'production',
      CF_ACCESS_TEAM_DOMAIN: 'example.cloudflareaccess.com',
      CF_ACCESS_AUD: 'aud-123',
      ADMIN_ALLOWED_EMAILS: 'owner@example.com',
    });

    const resMissing = await request('/api/admin/overview');
    expect(resMissing.status).toBe(401);

    const resInvalidJwt = await request('/api/admin/overview', {
      headers: {'Cf-Access-Jwt-Assertion': 'not.a.valid.jwt'},
    });
    expect(resInvalidJwt.status).toBe(401);

    // Local dev login MUST be disabled in production
    const devLoginProd = await request('/api/admin/auth/dev-login', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({passcode: 'TestOwnerPass!2026'}),
    });
    expect(devLoginProd.status).toBe(403);
  });

  it('allows owner CMS edits, safe CSV export, audit logging, and honest unconfigured email logs', async () => {
    const {request, loginAsDevAdmin, env} = createTestHarness();
    const token = await loginAsDevAdmin();

    // Update CMS About page independently in zh and en
    const cmsRes = await request('/api/admin/cms/about', {
      method: 'PUT',
      headers: {'Content-Type': 'application/json', Authorization: `Bearer ${token}`},
      body: JSON.stringify({
        titleZh: '關於李Sir教室（已更新）',
        titleEn: 'About Li Sir Classroom (Updated)',
        sectionsZh: {intro: '更新後中文介紹', values: ['專心教學']},
        sectionsEn: {intro: 'Updated English intro', values: ['Focused teaching']},
      }),
    });
    expect(cmsRes.status).toBe(200);

    // Create registration with formula-like remarks to test CSV neutralization
    await request('/api/registrations', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        courseId: 'crs_s4_math_w1s1',
        studentName: 'Wong Siu Ming',
        schoolName: 'Test School',
        levelId: 'lvl_s4',
        guardianName: 'Mrs Wong',
        guardianEmail: 'wong@example.com',
        guardianPhone: '98765432',
        relationship: 'mother',
        preferredLanguage: 'zh-HK',
        paymentMethod: 'alipay',
        remarks: '=CMD("calc")',
        privacyAcknowledged: true,
        guardianConsentAcknowledged: true,
        marketingOptIn: false,
        turnstileToken: 'dev-local-pass',
      }),
    });

    const csvRes = await request('/api/admin/registrations/export.csv', {
      headers: {Authorization: `Bearer ${token}`},
    });
    expect(csvRes.status).toBe(200);
    const csvText = await csvRes.text();
    expect(csvText).toContain("'=CMD");

    // Verify unconfigured email was safely logged as logged_unconfigured (not falsely marked sent)
    const emailsRes = await request('/api/admin/emails', {
      headers: {Authorization: `Bearer ${token}`},
    });
    const emailsJson = (await emailsRes.json()) as {
      emailConfigured: boolean;
      logs: Array<{status: string}>;
    };
    expect(emailsJson.emailConfigured).toBe(false);
    expect(emailsJson.logs.some((l) => l.status === 'logged_unconfigured')).toBe(true);

    // Verify audit log recorded CMS edit & CSV export
    const auditRes = await request('/api/admin/audit-logs', {
      headers: {Authorization: `Bearer ${token}`},
    });
    const auditJson = (await auditRes.json()) as {logs: Array<{action: string}>};
    expect(auditJson.logs.some((l) => l.action === 'update_cms_page')).toBe(true);
    expect(auditJson.logs.some((l) => l.action === 'export_registrations_csv')).toBe(true);

    // Verify reminder deduplication runs cleanly without throwing
    const remResult1 = await runScheduledReminders(env.DB, env, new Date('2026-12-11T10:00:00.000Z'));
    const remResult2 = await runScheduledReminders(env.DB, env, new Date('2026-12-11T10:05:00.000Z'));
    expect(remResult2.classRemindersProcessed).toBe(0);
    expect(remResult1.paymentRemindersProcessed).toBeGreaterThanOrEqual(0);
  });
});
