import {describe, expect, it} from 'vitest';
import {en} from '../src/lib/locales/en';
import {zhHK} from '../src/lib/locales/zh-HK';
import {createTestHarness} from './helpers/test-app';

describe('Public Website, Bilingual Dictionary, Calendar & SEO', () => {
  it('provides matching top-level bilingual keys for zh-HK and en', () => {
    expect(Object.keys(zhHK).sort()).toEqual(Object.keys(en).sort());
    expect(zhHK.nav.calendar).toBe('課程時間表');
    expect(en.nav.calendar).toBe('Calendar');
  });

  it('serves bootstrap settings, subjects, levels, and CMS pages', async () => {
    const {request} = createTestHarness();
    const res = await request('/api/public/bootstrap');
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      subjects: Array<{code: string}>;
      levels: Array<{code: string}>;
      pages: Record<string, unknown>;
    };
    expect(data.subjects.map((s) => s.code)).toContain('MATH');
    expect(data.subjects.map((s) => s.code)).toContain('PHYS');
    expect(data.levels.map((l) => l.code)).toEqual(['S4', 'S5', 'S6']);
    expect(data.pages).toHaveProperty('home');
    expect(data.pages).toHaveProperty('privacy');
  });

  it('excludes unpublished courses from public courses and calendar endpoints', async () => {
    const {request, loginAsDevAdmin} = createTestHarness();
    const token = await loginAsDevAdmin();

    // Create an unpublished course + session
    const createCourse = await request('/api/admin/courses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        slug: 'secret-unpublished-course',
        subjectId: 'sub_math',
        levelId: 'lvl_s6',
        weekNumber: 3,
        sessionNumber: 1,
        courseType: 'special',
        titleZh: '未公開課程',
        titleEn: 'Unpublished Draft Course',
        isPublished: false,
      }),
    });
    expect(createCourse.status).toBe(201);
    const {id: courseId} = (await createCourse.json()) as {id: string};

    await request('/api/admin/sessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        courseId,
        sessionLabelZh: '內部測試',
        sessionLabelEn: 'Internal Draft Session',
        startAt: '2026-12-28T02:00:00.000Z',
        endAt: '2026-12-28T03:30:00.000Z',
      }),
    });

    const pubCourses = await request('/api/public/courses');
    const coursesJson = (await pubCourses.json()) as {courses: Array<{slug: string}>};
    expect(coursesJson.courses.some((c) => c.slug === 'secret-unpublished-course')).toBe(false);

    const detailRes = await request('/api/public/courses/secret-unpublished-course');
    expect(detailRes.status).toBe(404);

    const calRes = await request('/api/public/calendar');
    const calJson = (await calRes.json()) as {events: Array<{slug: string}>};
    expect(calJson.events.some((e) => e.slug === 'secret-unpublished-course')).toBe(false);
  });

  it('filters calendar events by subject and generates valid robots.txt and sitemap.xml', async () => {
    const {request} = createTestHarness();

    const physCal = await request('/api/public/calendar?subjectId=sub_phys');
    expect(physCal.status).toBe(200);
    const physJson = (await physCal.json()) as {events: Array<{subject_code: string}>};
    expect(physJson.events.length).toBeGreaterThan(0);
    expect(physJson.events.every((e) => e.subject_code === 'PHYS')).toBe(true);

    const robots = await request('/robots.txt');
    expect(robots.status).toBe(200);
    const robotsTxt = await robots.text();
    expect(robotsTxt).toContain('Disallow: /admin');
    expect(robotsTxt).toContain('Disallow: /api/');

    const sitemap = await request('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    const xml = await sitemap.text();
    expect(xml).toContain('<urlset');
    expect(xml).toContain('/courses/s4-math-quadratic-w1-s1');
  });
});
