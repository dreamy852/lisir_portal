import {Hono} from 'hono';
import type {AppVariables, WorkerEnv} from '../types';

export const publicRoutes = new Hono<{Bindings: WorkerEnv; Variables: AppVariables}>();

// Serve public R2 media only (never private receipts!)
publicRoutes.get('/media/*', async (c) => {
  const rawPath = c.req.path.replace(/^\/api\/media\//, '');
  if (!rawPath || rawPath.includes('..') || rawPath.startsWith('private/')) {
    return c.json({error: 'forbidden'}, 403);
  }
  const key = rawPath.startsWith('public/') ? rawPath : `public/${rawPath}`;
  const object = await c.env.R2.get(key);
  if (!object) {
    return c.json({error: 'not_found'}, 404);
  }

  const headers = new Headers();
  headers.set('Content-Type', object.httpMetadata?.contentType || 'application/octet-stream');
  headers.set('Cache-Control', 'public, max-age=3600');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(object.body, {status: 200, headers});
});

// Public site bootstrap (settings, subjects, levels, published announcements, FAQs, pages)
publicRoutes.get('/public/bootstrap', async (c) => {
  const [levels, subjects, settingsRows, announcements, faqs, pages] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, code, name_zh, name_en, sort_order, is_active FROM school_levels WHERE is_active = 1 ORDER BY sort_order ASC`,
    ).all(),
    c.env.DB.prepare(
      `SELECT id, code, name_zh, name_en, accent_color, sort_order, is_active FROM subjects WHERE is_active = 1 ORDER BY sort_order ASC`,
    ).all(),
    c.env.DB.prepare(`SELECT key, value_json FROM site_settings WHERE key IN ('branding', 'contact', 'payments', 'general')`).all<{
      key: string;
      value_json: string;
    }>(),
    c.env.DB.prepare(
      `SELECT id, title_zh, title_en, body_zh, body_en, category, published_at, expires_at
       FROM announcements
       WHERE is_published = 1
         AND (expires_at IS NULL OR expires_at = '' OR expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
       ORDER BY published_at DESC, created_at DESC
       LIMIT 10`,
    ).all(),
    c.env.DB.prepare(
      `SELECT id, question_zh, question_en, answer_zh, answer_en, sort_order
       FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC`,
    ).all(),
    c.env.DB.prepare(
      `SELECT slug, title_zh, title_en, sections_json_zh, sections_json_en, updated_at FROM content_pages`,
    ).all<{
      slug: string;
      title_zh: string;
      title_en: string;
      sections_json_zh: string;
      sections_json_en: string;
      updated_at: string;
    }>(),
  ]);

  const settings: Record<string, unknown> = {};
  for (const row of settingsRows.results ?? []) {
    try {
      settings[row.key] = JSON.parse(row.value_json);
    } catch {
      settings[row.key] = {};
    }
  }

  const parsedPages: Record<string, unknown> = {};
  for (const p of pages.results ?? []) {
    parsedPages[p.slug] = {
      slug: p.slug,
      titleZh: p.title_zh,
      titleEn: p.title_en,
      sectionsZh: JSON.parse(p.sections_json_zh),
      sectionsEn: JSON.parse(p.sections_json_en),
      updatedAt: p.updated_at,
    };
  }

  return c.json({
    levels: levels.results ?? [],
    subjects: subjects.results ?? [],
    settings,
    announcements: announcements.results ?? [],
    faqs: faqs.results ?? [],
    pages: parsedPages,
  });
});

// Published courses listing (never exposes unpublished/archived courses)
publicRoutes.get('/public/courses', async (c) => {
  const subjectId = c.req.query('subjectId');
  const levelId = c.req.query('levelId');
  const courseType = c.req.query('courseType');

  const conditions = ['c.is_published = 1', 'c.is_archived = 0'];
  const binds: unknown[] = [];

  if (subjectId && subjectId !== 'all') {
    conditions.push('c.subject_id = ?');
    binds.push(subjectId);
  }
  if (levelId && levelId !== 'all') {
    conditions.push('c.level_id = ?');
    binds.push(levelId);
  }
  if (courseType && courseType !== 'all') {
    conditions.push('c.course_type = ?');
    binds.push(courseType);
  }

  const sql = `
    SELECT
      c.*,
      s.code AS subject_code, s.name_zh AS subject_name_zh, s.name_en AS subject_name_en, s.accent_color AS subject_color,
      l.code AS level_code, l.name_zh AS level_name_zh, l.name_en AS level_name_en,
      (
        SELECT COUNT(*) FROM registrations r
        WHERE r.course_id = c.id
          AND r.status IN ('pending_payment', 'receipt_submitted', 'awaiting_verification', 'confirmed')
      ) AS active_registrations_count
    FROM courses c
    JOIN subjects s ON s.id = c.subject_id
    JOIN school_levels l ON l.id = c.level_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY l.sort_order ASC, c.week_number ASC, c.session_number ASC, c.created_at DESC
  `;

  const stmt = c.env.DB.prepare(sql);
  const coursesResult = binds.length > 0 ? await stmt.bind(...binds).all() : await stmt.all();
  const courses = coursesResult.results ?? [];

  const sessionsResult = await c.env.DB.prepare(
    `SELECT cs.*
     FROM course_sessions cs
     JOIN courses c ON c.id = cs.course_id
     WHERE c.is_published = 1 AND c.is_archived = 0 AND cs.status != 'cancelled'
     ORDER BY cs.start_at ASC`,
  ).all<{course_id: string}>();

  const sessionsByCourse = new Map<string, unknown[]>();
  for (const s of sessionsResult.results ?? []) {
    const arr = sessionsByCourse.get(s.course_id) ?? [];
    arr.push(s);
    sessionsByCourse.set(s.course_id, arr);
  }

  const enriched = courses.map((course) => ({
    ...course,
    sessions: sessionsByCourse.get((course as {id: string}).id) ?? [],
  }));

  return c.json({courses: enriched});
});

// Single published course detail by slug or id
publicRoutes.get('/public/courses/:slugOrId', async (c) => {
  const param = c.req.param('slugOrId');
  const course = await c.env.DB.prepare(
    `SELECT
       c.*,
       s.code AS subject_code, s.name_zh AS subject_name_zh, s.name_en AS subject_name_en, s.accent_color AS subject_color,
       l.code AS level_code, l.name_zh AS level_name_zh, l.name_en AS level_name_en,
       (
         SELECT COUNT(*) FROM registrations r
         WHERE r.course_id = c.id
           AND r.status IN ('pending_payment', 'receipt_submitted', 'awaiting_verification', 'confirmed')
       ) AS active_registrations_count
     FROM courses c
     JOIN subjects s ON s.id = c.subject_id
     JOIN school_levels l ON l.id = c.level_id
     WHERE (c.slug = ? OR c.id = ?) AND c.is_published = 1 AND c.is_archived = 0
     LIMIT 1`,
  )
    .bind(param, param)
    .first();

  if (!course) {
    return c.json({error: 'course_not_found'}, 404);
  }

  const sessions = await c.env.DB.prepare(
    `SELECT * FROM course_sessions WHERE course_id = ? ORDER BY start_at ASC`,
  )
    .bind((course as {id: string}).id)
    .all();

  return c.json({
    course: {
      ...course,
      sessions: sessions.results ?? [],
    },
  });
});

// Public calendar events (ONLY published courses, zero unpublished or student info)
publicRoutes.get('/public/calendar', async (c) => {
  const subjectId = c.req.query('subjectId');
  const levelId = c.req.query('levelId');
  const courseType = c.req.query('courseType');

  const conditions = ['c.is_published = 1', 'c.is_archived = 0'];
  const binds: unknown[] = [];

  if (subjectId && subjectId !== 'all') {
    conditions.push('c.subject_id = ?');
    binds.push(subjectId);
  }
  if (levelId && levelId !== 'all') {
    conditions.push('c.level_id = ?');
    binds.push(levelId);
  }
  if (courseType && courseType !== 'all') {
    conditions.push('c.course_type = ?');
    binds.push(courseType);
  }

  const sql = `
    SELECT
      cs.id,
      cs.course_id,
      cs.session_label_zh,
      cs.session_label_en,
      cs.start_at,
      cs.end_at,
      cs.timezone,
      cs.status AS session_status,
      cs.venue_override_zh,
      cs.venue_override_en,
      c.slug,
      c.title_zh,
      c.title_en,
      c.course_type,
      c.season_tag,
      c.week_number,
      c.session_number,
      c.enrolment_status,
      c.max_capacity,
      c.waitlist_enabled,
      c.venue_zh,
      c.venue_en,
      s.id AS subject_id,
      s.code AS subject_code,
      s.name_zh AS subject_name_zh,
      s.name_en AS subject_name_en,
      s.accent_color AS subject_color,
      l.id AS level_id,
      l.code AS level_code,
      l.name_zh AS level_name_zh,
      l.name_en AS level_name_en,
      (
        SELECT COUNT(*) FROM registrations r
        WHERE r.course_id = c.id
          AND r.status IN ('pending_payment', 'receipt_submitted', 'awaiting_verification', 'confirmed')
      ) AS active_registrations_count
    FROM course_sessions cs
    JOIN courses c ON c.id = cs.course_id
    JOIN subjects s ON s.id = c.subject_id
    JOIN school_levels l ON l.id = c.level_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY cs.start_at ASC
  `;

  const stmt = c.env.DB.prepare(sql);
  const res = binds.length > 0 ? await stmt.bind(...binds).all() : await stmt.all();

  return c.json({events: res.results ?? []});
});
