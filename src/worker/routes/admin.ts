import {Hono} from 'hono';
import {
  announcementUpsertSchema,
  cmsUpdateSchema,
  courseUpsertSchema,
  faqUpsertSchema,
  levelUpsertSchema,
  paymentDecisionSchema,
  registrationUpdateSchema,
  sessionUpsertSchema,
  subjectUpsertSchema,
} from '../../shared/schemas';
import type {Language} from '../../shared/types';
import {
  hashDevPasscode,
  requireAdminMiddleware,
  resolveAdminIdentity,
  signDevSessionToken,
  verifyDevPasscode,
} from '../middleware/auth';
import {getClientIp} from '../middleware/rateLimit';
import {hashIpAddress, logAdminActivity} from '../services/audit';
import {buildCsvDocument} from '../services/csv';
import {dispatchEmail} from '../services/email';
import {runScheduledReminders} from '../services/reminders';
import type {AppVariables, WorkerEnv} from '../types';

export const adminRoutes = new Hono<{Bindings: WorkerEnv; Variables: AppVariables}>();

const PUBLIC_MEDIA_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']);
const MAX_MEDIA_BYTES = 4 * 1024 * 1024;

// ---------------------------------------------------------------------------
// Authentication status & local dev preview auth (never enabled in production)
// ---------------------------------------------------------------------------
adminRoutes.get('/auth/status', async (c) => {
  const identity = await resolveAdminIdentity(c);
  const hasCfAccess = Boolean(c.env.CF_ACCESS_TEAM_DOMAIN && c.env.CF_ACCESS_AUD);
  const isProd = c.env.ENVIRONMENT === 'production';

  if (identity) {
    return c.json({
      authenticated: true,
      email: identity.email,
      authMethod: identity.authMethod,
      cfAccessEnabled: hasCfAccess,
      needsSetup: false,
    });
  }

  if (isProd || hasCfAccess) {
    return c.json({
      authenticated: false,
      cfAccessEnabled: hasCfAccess,
      needsSetup: false,
      environment: isProd ? 'production' : 'development',
    });
  }

  // Check if local dev passcode is configured in env or claimed in DB
  const hasEnvPasscode = Boolean(c.env.ADMIN_DEV_PASSCODE && c.env.ADMIN_DEV_PASSCODE.trim().length > 0);
  const storedCred = await c.env.DB.prepare(
    `SELECT value_json FROM site_settings WHERE key = '_admin_dev_credential'`,
  ).first<{value_json: string}>();

  return c.json({
    authenticated: false,
    cfAccessEnabled: false,
    needsSetup: !hasEnvPasscode && !storedCred,
    environment: 'development',
  });
});

adminRoutes.post('/auth/dev-setup', async (c) => {
  if (c.env.ENVIRONMENT === 'production' || (c.env.CF_ACCESS_TEAM_DOMAIN && c.env.CF_ACCESS_AUD)) {
    return c.json({error: 'forbidden', message: 'Local dev setup is disabled.'}, 403);
  }
  if (c.env.ADMIN_DEV_PASSCODE && c.env.ADMIN_DEV_PASSCODE.trim().length > 0) {
    return c.json({error: 'already_configured', message: 'Passcode is configured via environment.'}, 409);
  }
  const existing = await c.env.DB.prepare(
    `SELECT value_json FROM site_settings WHERE key = '_admin_dev_credential'`,
  ).first();
  if (existing) {
    return c.json({error: 'already_claimed', message: 'Admin passcode has already been claimed.'}, 409);
  }

  const body = (await c.req.json().catch(() => ({}))) as {email?: string; passcode?: string};
  const email = (body.email || '').trim().toLowerCase();
  const passcode = (body.passcode || '').trim();
  if (!email.includes('@') || passcode.length < 8) {
    return c.json(
      {error: 'validation_error', message: 'Provide a valid owner email and a passcode of at least 8 characters.'},
      400,
    );
  }

  const hash = await hashDevPasscode(passcode);
  await c.env.DB.prepare(
    `INSERT INTO site_settings (key, value_json) VALUES ('_admin_dev_credential', ?)`,
  )
    .bind(JSON.stringify({email, hash}))
    .run();

  const token = await signDevSessionToken(email, c.env);
  return c.json({token, email}, 201);
});

adminRoutes.post('/auth/dev-login', async (c) => {
  if (c.env.ENVIRONMENT === 'production' || (c.env.CF_ACCESS_TEAM_DOMAIN && c.env.CF_ACCESS_AUD)) {
    return c.json({error: 'forbidden', message: 'Local dev login is disabled.'}, 403);
  }
  const body = (await c.req.json().catch(() => ({}))) as {passcode?: string};
  const passcode = (body.passcode || '').trim();
  if (!passcode) {
    return c.json({error: 'validation_error', message: 'Passcode is required.'}, 400);
  }

  const envPasscode = c.env.ADMIN_DEV_PASSCODE?.trim();
  if (envPasscode) {
    if (passcode !== envPasscode) {
      return c.json({error: 'invalid_credentials', message: 'Incorrect administrator passcode.'}, 401);
    }
    const email = (c.env.ADMIN_ALLOWED_EMAILS?.split(',')[0] || 'owner@lisirclassroom.local')
      .trim()
      .toLowerCase();
    const token = await signDevSessionToken(email, c.env);
    return c.json({token, email});
  }

  const stored = await c.env.DB.prepare(
    `SELECT value_json FROM site_settings WHERE key = '_admin_dev_credential'`,
  ).first<{value_json: string}>();
  if (!stored) {
    return c.json({error: 'not_initialized', message: 'First-run setup required.'}, 400);
  }

  const parsed = JSON.parse(stored.value_json) as {email: string; hash: string};
  const ok = await verifyDevPasscode(passcode, parsed.hash);
  if (!ok) {
    return c.json({error: 'invalid_credentials', message: 'Incorrect administrator passcode.'}, 401);
  }

  const token = await signDevSessionToken(parsed.email, c.env);
  return c.json({token, email: parsed.email});
});

// ---------------------------------------------------------------------------
// All routes below require verified Cloudflare Access (or local dev Bearer)
// ---------------------------------------------------------------------------
adminRoutes.use('/*', requireAdminMiddleware);

// Overview Dashboard
adminRoutes.get('/overview', async (c) => {
  const nowIso = new Date().toISOString();
  const [
    totalRegs,
    pendingRegs,
    awaitingVerify,
    confirmedRegs,
    upcomingClasses,
    upcomingSpecial,
    recentEnquiries,
    recentActivity,
  ] = await Promise.all([
    c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM registrations`).first<{cnt: number}>(),
    c.env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM registrations WHERE status IN ('pending_payment', 'waitlisted')`,
    ).first<{cnt: number}>(),
    c.env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM payments WHERE payment_status IN ('receipt_submitted', 'awaiting_verification')`,
    ).first<{cnt: number}>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM registrations WHERE status = 'confirmed'`).first<{cnt: number}>(),
    c.env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM course_sessions WHERE status = 'scheduled' AND start_at >= ?`,
    )
      .bind(nowIso)
      .first<{cnt: number}>(),
    c.env.DB.prepare(
      `SELECT COUNT(DISTINCT c.id) AS cnt FROM courses c
       JOIN course_sessions cs ON cs.course_id = c.id
       WHERE c.course_type = 'special' AND c.is_archived = 0 AND cs.status = 'scheduled' AND cs.start_at >= ?`,
    )
      .bind(nowIso)
      .first<{cnt: number}>(),
    c.env.DB.prepare(`SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 6`).all(),
    c.env.DB.prepare(`SELECT * FROM admin_activity_logs ORDER BY created_at DESC LIMIT 10`).all(),
  ]);

  const emailConfigured = Boolean(
    c.env.EMAIL_PROVIDER?.trim() && c.env.EMAIL_FROM_ADDRESS?.trim() && c.env.EMAIL_API_TOKEN?.trim(),
  );

  return c.json({
    metrics: {
      totalRegistrations: totalRegs?.cnt ?? 0,
      pendingRegistrations: pendingRegs?.cnt ?? 0,
      awaitingVerificationReceipts: awaitingVerify?.cnt ?? 0,
      confirmedRegistrations: confirmedRegs?.cnt ?? 0,
      upcomingClasses: upcomingClasses?.cnt ?? 0,
      upcomingSpecialCourses: upcomingSpecial?.cnt ?? 0,
    },
    recentEnquiries: recentEnquiries.results ?? [],
    recentActivity: recentActivity.results ?? [],
    emailConfigured,
  });
});

// Subjects & Levels (extensible taxonomies)
adminRoutes.get('/taxonomies', async (c) => {
  const [subjects, levels] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM subjects ORDER BY sort_order ASC`).all(),
    c.env.DB.prepare(`SELECT * FROM school_levels ORDER BY sort_order ASC`).all(),
  ]);
  return c.json({subjects: subjects.results ?? [], levels: levels.results ?? []});
});

adminRoutes.post('/subjects', async (c) => {
  const parsed = subjectUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;
  const id = `sub_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO subjects (id, code, name_zh, name_en, accent_color, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, d.code, d.nameZh, d.nameEn, d.accentColor, d.sortOrder, d.isActive ? 1 : 0)
    .run();
  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'create_subject',
    entityType: 'subject',
    entityId: id,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json({id}, 201);
});

adminRoutes.put('/subjects/:id', async (c) => {
  const id = c.req.param('id');
  const parsed = subjectUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE subjects SET code = ?, name_zh = ?, name_en = ?, accent_color = ?, sort_order = ?, is_active = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
  )
    .bind(d.code, d.nameZh, d.nameEn, d.accentColor, d.sortOrder, d.isActive ? 1 : 0, id)
    .run();
  return c.json({ok: true});
});

adminRoutes.post('/levels', async (c) => {
  const parsed = levelUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;
  const id = `lvl_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO school_levels (id, code, name_zh, name_en, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, d.code, d.nameZh, d.nameEn, d.sortOrder, d.isActive ? 1 : 0)
    .run();
  return c.json({id}, 201);
});

adminRoutes.put('/levels/:id', async (c) => {
  const id = c.req.param('id');
  const parsed = levelUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE school_levels SET code = ?, name_zh = ?, name_en = ?, sort_order = ?, is_active = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
  )
    .bind(d.code, d.nameZh, d.nameEn, d.sortOrder, d.isActive ? 1 : 0, id)
    .run();
  return c.json({ok: true});
});

// Courses CRUD
adminRoutes.get('/courses', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT c.*, s.name_zh AS subject_name_zh, s.name_en AS subject_name_en, s.code AS subject_code,
            l.name_zh AS level_name_zh, l.name_en AS level_name_en, l.code AS level_code,
            (SELECT COUNT(*) FROM registrations r WHERE r.course_id = c.id AND r.status IN ('pending_payment', 'receipt_submitted', 'awaiting_verification', 'confirmed')) AS active_registrations_count
     FROM courses c
     JOIN subjects s ON s.id = c.subject_id
     JOIN school_levels l ON l.id = c.level_id
     ORDER BY c.is_archived ASC, c.created_at DESC`,
  ).all();
  return c.json({courses: rows.results ?? []});
});

adminRoutes.post('/courses', async (c) => {
  const parsed = courseUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;
  const id = `crs_${crypto.randomUUID().slice(0, 10)}`;

  await c.env.DB.prepare(
    `INSERT INTO courses (
      id, slug, subject_id, level_id, week_number, session_number, course_type, season_tag,
      title_zh, title_en, description_zh, description_en, rationale_zh, rationale_en,
      objectives_zh, objectives_en, duration_minutes, venue_zh, venue_en, teacher_info_zh, teacher_info_en,
      fee_hkd, fee_note_zh, fee_note_en, max_capacity, waitlist_enabled, enrolment_status,
      is_published, is_archived, image_r2_key, registration_deadline, payment_deadline_hours
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      d.slug,
      d.subjectId,
      d.levelId,
      d.weekNumber,
      d.sessionNumber,
      d.courseType,
      d.seasonTag,
      d.titleZh,
      d.titleEn,
      d.descriptionZh,
      d.descriptionEn,
      d.rationaleZh,
      d.rationaleEn,
      d.objectivesZh,
      d.objectivesEn,
      d.durationMinutes,
      d.venueZh,
      d.venueEn,
      d.teacherInfoZh,
      d.teacherInfoEn,
      d.feeHkd,
      d.feeNoteZh,
      d.feeNoteEn,
      d.maxCapacity,
      d.waitlistEnabled ? 1 : 0,
      d.enrolmentStatus,
      d.isPublished ? 1 : 0,
      d.isArchived ? 1 : 0,
      d.imageR2Key,
      d.registrationDeadline,
      d.paymentDeadlineHours,
    )
    .run();

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'create_course',
    entityType: 'course',
    entityId: id,
    details: {titleEn: d.titleEn, isPublished: d.isPublished},
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });

  return c.json({id}, 201);
});

adminRoutes.put('/courses/:id', async (c) => {
  const id = c.req.param('id');
  const parsed = courseUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;

  await c.env.DB.prepare(
    `UPDATE courses SET
      slug = ?, subject_id = ?, level_id = ?, week_number = ?, session_number = ?, course_type = ?, season_tag = ?,
      title_zh = ?, title_en = ?, description_zh = ?, description_en = ?, rationale_zh = ?, rationale_en = ?,
      objectives_zh = ?, objectives_en = ?, duration_minutes = ?, venue_zh = ?, venue_en = ?, teacher_info_zh = ?, teacher_info_en = ?,
      fee_hkd = ?, fee_note_zh = ?, fee_note_en = ?, max_capacity = ?, waitlist_enabled = ?, enrolment_status = ?,
      is_published = ?, is_archived = ?, image_r2_key = ?, registration_deadline = ?, payment_deadline_hours = ?,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ?`,
  )
    .bind(
      d.slug,
      d.subjectId,
      d.levelId,
      d.weekNumber,
      d.sessionNumber,
      d.courseType,
      d.seasonTag,
      d.titleZh,
      d.titleEn,
      d.descriptionZh,
      d.descriptionEn,
      d.rationaleZh,
      d.rationaleEn,
      d.objectivesZh,
      d.objectivesEn,
      d.durationMinutes,
      d.venueZh,
      d.venueEn,
      d.teacherInfoZh,
      d.teacherInfoEn,
      d.feeHkd,
      d.feeNoteZh,
      d.feeNoteEn,
      d.maxCapacity,
      d.waitlistEnabled ? 1 : 0,
      d.enrolmentStatus,
      d.isPublished ? 1 : 0,
      d.isArchived ? 1 : 0,
      d.imageR2Key,
      d.registrationDeadline,
      d.paymentDeadlineHours,
      id,
    )
    .run();

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'update_course',
    entityType: 'course',
    entityId: id,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json({ok: true});
});

adminRoutes.post('/courses/:id/duplicate', async (c) => {
  const sourceId = c.req.param('id');
  const source = await c.env.DB.prepare(`SELECT * FROM courses WHERE id = ?`).bind(sourceId).first<Record<string, unknown>>();
  if (!source) return c.json({error: 'not_found'}, 404);

  const newId = `crs_${crypto.randomUUID().slice(0, 10)}`;
  const newSlug = `${String(source.slug)}-copy-${crypto.randomUUID().slice(0, 4)}`;

  await c.env.DB.prepare(
    `INSERT INTO courses (
      id, slug, subject_id, level_id, week_number, session_number, course_type, season_tag,
      title_zh, title_en, description_zh, description_en, rationale_zh, rationale_en,
      objectives_zh, objectives_en, duration_minutes, venue_zh, venue_en, teacher_info_zh, teacher_info_en,
      fee_hkd, fee_note_zh, fee_note_en, max_capacity, waitlist_enabled, enrolment_status,
      is_published, is_archived, image_r2_key, registration_deadline, payment_deadline_hours
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
  )
    .bind(
      newId,
      newSlug,
      source.subject_id,
      source.level_id,
      source.week_number,
      source.session_number,
      source.course_type,
      source.season_tag,
      `${source.title_zh}（副本）`,
      `${source.title_en} (Copy)`,
      source.description_zh,
      source.description_en,
      source.rationale_zh,
      source.rationale_en,
      source.objectives_zh,
      source.objectives_en,
      source.duration_minutes,
      source.venue_zh,
      source.venue_en,
      source.teacher_info_zh,
      source.teacher_info_en,
      source.fee_hkd,
      source.fee_note_zh,
      source.fee_note_en,
      source.max_capacity,
      source.waitlist_enabled,
      'open',
      source.image_r2_key,
      source.registration_deadline,
      source.payment_deadline_hours,
    )
    .run();

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'duplicate_course',
    entityType: 'course',
    entityId: newId,
    details: {sourceId},
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });

  return c.json({id: newId, slug: newSlug}, 201);
});

adminRoutes.patch('/courses/:id/status', async (c) => {
  const id = c.req.param('id');
  const body = (await c.req.json().catch(() => ({}))) as {
    isPublished?: boolean;
    isArchived?: boolean;
    enrolmentStatus?: string;
  };
  if (typeof body.isPublished === 'boolean') {
    await c.env.DB.prepare(
      `UPDATE courses SET is_published = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
    )
      .bind(body.isPublished ? 1 : 0, id)
      .run();
  }
  if (typeof body.isArchived === 'boolean') {
    await c.env.DB.prepare(
      `UPDATE courses SET is_archived = ?, is_published = CASE WHEN ? = 1 THEN 0 ELSE is_published END, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
    )
      .bind(body.isArchived ? 1 : 0, body.isArchived ? 1 : 0, id)
      .run();
  }
  if (body.enrolmentStatus) {
    await c.env.DB.prepare(
      `UPDATE courses SET enrolment_status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
    )
      .bind(body.enrolmentStatus, id)
      .run();
  }
  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'update_course_status',
    entityType: 'course',
    entityId: id,
    details: body,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json({ok: true});
});

adminRoutes.delete('/courses/:id', async (c) => {
  const id = c.req.param('id');
  const regCount = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM registrations WHERE course_id = ?`)
    .bind(id)
    .first<{cnt: number}>();
  if ((regCount?.cnt ?? 0) > 0) {
    return c.json(
      {
        error: 'course_has_registrations',
        message: 'Courses with existing student registrations cannot be deleted. Archive the course instead.',
      },
      409,
    );
  }
  await c.env.DB.prepare(`DELETE FROM courses WHERE id = ?`).bind(id).run();
  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'delete_course',
    entityType: 'course',
    entityId: id,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json({ok: true});
});

// Calendar Sessions CRUD
adminRoutes.get('/sessions', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT cs.*, c.title_zh AS course_title_zh, c.title_en AS course_title_en, c.is_published, c.course_type
     FROM course_sessions cs
     JOIN courses c ON c.id = cs.course_id
     ORDER BY cs.start_at ASC`,
  ).all();
  return c.json({sessions: rows.results ?? []});
});

adminRoutes.post('/sessions', async (c) => {
  const parsed = sessionUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;
  const id = `ses_${crypto.randomUUID().slice(0, 10)}`;
  await c.env.DB.prepare(
    `INSERT INTO course_sessions (id, course_id, session_label_zh, session_label_en, start_at, end_at, timezone, status, venue_override_zh, venue_override_en, notes_zh, notes_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      d.courseId,
      d.sessionLabelZh,
      d.sessionLabelEn,
      d.startAt,
      d.endAt,
      d.timezone,
      d.status,
      d.venueOverrideZh,
      d.venueOverrideEn,
      d.notesZh,
      d.notesEn,
    )
    .run();
  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'create_session',
    entityType: 'course_session',
    entityId: id,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json({id}, 201);
});

adminRoutes.put('/sessions/:id', async (c) => {
  const id = c.req.param('id');
  const raw = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const notifyEnrolled = raw.notifyEnrolled === true;
  const parsed = sessionUpsertSchema.safeParse(raw);
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;

  await c.env.DB.prepare(
    `UPDATE course_sessions SET
      course_id = ?, session_label_zh = ?, session_label_en = ?, start_at = ?, end_at = ?, timezone = ?, status = ?,
      venue_override_zh = ?, venue_override_en = ?, notes_zh = ?, notes_en = ?,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ?`,
  )
    .bind(
      d.courseId,
      d.sessionLabelZh,
      d.sessionLabelEn,
      d.startAt,
      d.endAt,
      d.timezone,
      d.status,
      d.venueOverrideZh,
      d.venueOverrideEn,
      d.notesZh,
      d.notesEn,
      id,
    )
    .run();

  if (notifyEnrolled) {
    const enrolled = await c.env.DB.prepare(
      `SELECT r.id, r.preferred_language, g.name AS guardian_name, g.email AS guardian_email,
              c.title_zh, c.title_en, c.venue_zh, c.venue_en
       FROM registrations r
       JOIN guardians g ON g.id = r.guardian_id
       JOIN courses c ON c.id = r.course_id
       WHERE r.course_id = ? AND r.status IN ('confirmed', 'awaiting_verification', 'pending_payment')`,
    )
      .bind(d.courseId)
      .all<{
        id: string;
        preferred_language: Language;
        guardian_name: string;
        guardian_email: string;
        title_zh: string;
        title_en: string;
        venue_zh: string;
        venue_en: string;
      }>();

    for (const reg of enrolled.results ?? []) {
      const lang: Language = reg.preferred_language === 'en' ? 'en' : 'zh-HK';
      await dispatchEmail(c.env.DB, c.env, {
        to: reg.guardian_email,
        templateKey: 'schedule_change',
        language: lang,
        payload: {
          guardianName: reg.guardian_name,
          courseTitle: lang === 'zh-HK' ? reg.title_zh : reg.title_en,
          sessionTime: new Intl.DateTimeFormat(lang === 'zh-HK' ? 'zh-HK' : 'en-HK', {
            timeZone: 'Asia/Hong_Kong',
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(d.startAt)),
          venue: lang === 'zh-HK' ? d.venueOverrideZh || reg.venue_zh : d.venueOverrideEn || reg.venue_en,
          remarks: lang === 'zh-HK' ? d.notesZh : d.notesEn,
        },
        relatedEntityType: 'course_session',
        relatedEntityId: id,
      });
    }
  }

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'update_session',
    entityType: 'course_session',
    entityId: id,
    details: {status: d.status, notifyEnrolled},
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json({ok: true});
});

adminRoutes.delete('/sessions/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare(`DELETE FROM course_sessions WHERE id = ?`).bind(id).run();
  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'delete_session',
    entityType: 'course_session',
    entityId: id,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json({ok: true});
});

// Registrations & Student Records
adminRoutes.get('/registrations', async (c) => {
  const search = c.req.query('q')?.trim() ?? '';
  const courseId = c.req.query('courseId')?.trim() ?? '';
  const status = c.req.query('status')?.trim() ?? '';
  const dateFrom = c.req.query('dateFrom')?.trim() ?? '';

  const conditions: string[] = ['1=1'];
  const binds: unknown[] = [];

  if (search) {
    conditions.push(`(r.reference_code LIKE ? OR s.name LIKE ? OR s.school_name LIKE ? OR g.name LIKE ? OR g.email LIKE ? OR g.phone LIKE ?)`);
    const like = `%${search}%`;
    binds.push(like, like, like, like, like, like);
  }
  if (courseId && courseId !== 'all') {
    conditions.push('r.course_id = ?');
    binds.push(courseId);
  }
  if (status && status !== 'all') {
    conditions.push('r.status = ?');
    binds.push(status);
  }
  if (dateFrom) {
    conditions.push('r.submitted_at >= ?');
    binds.push(dateFrom);
  }

  const sql = `
    SELECT
      r.*,
      c.title_zh AS course_title_zh, c.title_en AS course_title_en, c.slug AS course_slug,
      s.name AS student_name, s.school_name, s.level_id,
      l.code AS level_code, l.name_zh AS level_name_zh, l.name_en AS level_name_en,
      g.name AS guardian_name, g.email AS guardian_email, g.phone AS guardian_phone, g.relationship,
      p.id AS payment_id, p.payment_method, p.expected_amount_hkd, p.payment_status, p.verified_at, p.admin_remarks AS payment_remarks,
      (SELECT COUNT(*) FROM receipt_files rf WHERE rf.payment_id = p.id) AS receipt_count
    FROM registrations r
    JOIN courses c ON c.id = r.course_id
    JOIN students s ON s.id = r.student_id
    JOIN school_levels l ON l.id = s.level_id
    JOIN guardians g ON g.id = r.guardian_id
    LEFT JOIN payments p ON p.registration_id = r.id
    WHERE ${conditions.join(' AND ')}
    ORDER BY r.submitted_at DESC
  `;

  const stmt = c.env.DB.prepare(sql);
  const res = binds.length > 0 ? await stmt.bind(...binds).all() : await stmt.all();
  return c.json({registrations: res.results ?? []});
});

adminRoutes.get('/registrations/export.csv', async (c) => {
  const courseId = c.req.query('courseId')?.trim() ?? '';
  const status = c.req.query('status')?.trim() ?? '';

  const conditions = ['1=1'];
  const binds: unknown[] = [];
  if (courseId && courseId !== 'all') {
    conditions.push('r.course_id = ?');
    binds.push(courseId);
  }
  if (status && status !== 'all') {
    conditions.push('r.status = ?');
    binds.push(status);
  }

  const sql = `
    SELECT r.reference_code, r.status, r.submitted_at, r.preferred_language, r.remarks, r.admin_notes,
           c.title_zh, c.title_en,
           s.name AS student_name, s.school_name, l.code AS level_code,
           g.name AS guardian_name, g.email AS guardian_email, g.phone AS guardian_phone, g.relationship,
           p.payment_method, p.payment_status, p.expected_amount_hkd, p.verified_at
    FROM registrations r
    JOIN courses c ON c.id = r.course_id
    JOIN students s ON s.id = r.student_id
    JOIN school_levels l ON l.id = s.level_id
    JOIN guardians g ON g.id = r.guardian_id
    LEFT JOIN payments p ON p.registration_id = r.id
    WHERE ${conditions.join(' AND ')}
    ORDER BY r.submitted_at DESC
  `;

  const stmt = c.env.DB.prepare(sql);
  const rows = binds.length > 0 ? await stmt.bind(...binds).all<Record<string, string | number | null>>() : await stmt.all<Record<string, string | number | null>>();

  const headers = [
    'Reference Code',
    'Registration Status',
    'Course (EN)',
    'Course (ZH)',
    'Student Name',
    'School',
    'Level',
    'Guardian Name',
    'Guardian Email',
    'Guardian Phone',
    'Relationship',
    'Payment Method',
    'Payment Status',
    'Expected Fee (HKD)',
    'Verified At',
    'Submitted At',
    'Remarks',
    'Admin Notes',
  ];

  const csvRows = (rows.results ?? []).map((r) => [
    r.reference_code,
    r.status,
    r.title_en,
    r.title_zh,
    r.student_name,
    r.school_name,
    r.level_code,
    r.guardian_name,
    r.guardian_email,
    r.guardian_phone,
    r.relationship,
    r.payment_method,
    r.payment_status,
    r.expected_amount_hkd,
    r.verified_at,
    r.submitted_at,
    r.remarks,
    r.admin_notes,
  ]);

  const csvContent = buildCsvDocument(headers, csvRows);
  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'export_registrations_csv',
    entityType: 'registration',
    details: {count: csvRows.length},
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });

  return new Response(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="li-sir-registrations-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
});

adminRoutes.patch('/registrations/:id', async (c) => {
  const id = c.req.param('id');
  const parsed = registrationUpdateSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;

  await c.env.DB.prepare(
    `UPDATE registrations SET status = ?, admin_notes = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
  )
    .bind(d.status, d.adminNotes, id)
    .run();

  if (d.status === 'cancelled') {
    await c.env.DB.prepare(
      `UPDATE payments SET payment_status = 'cancelled', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE registration_id = ?`,
    )
      .bind(id)
      .run();
  }

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'update_registration',
    entityType: 'registration',
    entityId: id,
    details: {status: d.status},
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });

  return c.json({ok: true});
});

adminRoutes.delete('/registrations/:id', async (c) => {
  const id = c.req.param('id');
  const reg = await c.env.DB.prepare(
    `SELECT r.student_id, r.guardian_id, p.id AS payment_id
     FROM registrations r
     LEFT JOIN payments p ON p.registration_id = r.id
     WHERE r.id = ?`,
  )
    .bind(id)
    .first<{student_id: string; guardian_id: string; payment_id: string | null}>();
  if (!reg) return c.json({error: 'not_found'}, 404);

  if (reg.payment_id) {
    const receipts = await c.env.DB.prepare(`SELECT r2_object_key FROM receipt_files WHERE payment_id = ?`)
      .bind(reg.payment_id)
      .all<{r2_object_key: string}>();
    for (const file of receipts.results ?? []) {
      await c.env.R2.delete(file.r2_object_key);
    }
  }

  await c.env.DB.batch([
    c.env.DB.prepare(`DELETE FROM registrations WHERE id = ?`).bind(id),
    c.env.DB.prepare(`DELETE FROM students WHERE id = ?`).bind(reg.student_id),
    c.env.DB.prepare(`DELETE FROM guardians WHERE id = ?`).bind(reg.guardian_id),
  ]);

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'delete_registration_pii',
    entityType: 'registration',
    entityId: id,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json({ok: true});
});

// Payments & Secure Private Receipt Verification
adminRoutes.get('/payments', async (c) => {
  const payments = await c.env.DB.prepare(
    `SELECT
       p.*,
       r.reference_code, r.status AS registration_status, r.preferred_language,
       c.title_zh AS course_title_zh, c.title_en AS course_title_en,
       s.name AS student_name, s.school_name,
       g.name AS guardian_name, g.email AS guardian_email, g.phone AS guardian_phone
     FROM payments p
     JOIN registrations r ON r.id = p.registration_id
     JOIN courses c ON c.id = r.course_id
     JOIN students s ON s.id = r.student_id
     JOIN guardians g ON g.id = r.guardian_id
     ORDER BY
       CASE WHEN p.payment_status IN ('awaiting_verification', 'receipt_submitted') THEN 0 ELSE 1 END,
       p.updated_at DESC`,
  ).all();

  const files = await c.env.DB.prepare(
    `SELECT id, payment_id, original_filename, mime_type, file_size_bytes, uploaded_at FROM receipt_files ORDER BY uploaded_at DESC`,
  ).all<{payment_id: string}>();

  const filesByPayment = new Map<string, unknown[]>();
  for (const f of files.results ?? []) {
    const arr = filesByPayment.get(f.payment_id) ?? [];
    arr.push(f);
    filesByPayment.set(f.payment_id, arr);
  }

  const enriched = (payments.results ?? []).map((p) => ({
    ...p,
    receipts: filesByPayment.get((p as {id: string}).id) ?? [],
  }));

  return c.json({payments: enriched});
});

// Authenticated Admin-ONLY Private Receipt Download / Preview
adminRoutes.get('/receipts/:id/file', async (c) => {
  const receiptId = c.req.param('id');
  const download = c.req.query('download') === '1';

  const row = await c.env.DB.prepare(
    `SELECT r2_object_key, original_filename, mime_type FROM receipt_files WHERE id = ? LIMIT 1`,
  )
    .bind(receiptId)
    .first<{r2_object_key: string; original_filename: string; mime_type: string}>();

  if (!row) {
    return c.json({error: 'not_found'}, 404);
  }

  const obj = await c.env.R2.get(row.r2_object_key);
  if (!obj) {
    return c.json({error: 'file_missing_in_storage'}, 404);
  }

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: download ? 'download_receipt' : 'preview_receipt',
    entityType: 'receipt_file',
    entityId: receiptId,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });

  const headers = new Headers();
  headers.set('Content-Type', row.mime_type || 'application/octet-stream');
  headers.set(
    'Content-Disposition',
    `${download ? 'attachment' : 'inline'}; filename="${row.original_filename.replace(/"/g, '')}"`,
  );
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Cache-Control', 'private, no-store');

  return new Response(obj.body, {status: 200, headers});
});

adminRoutes.post('/payments/:id/verify', async (c) => {
  const paymentId = c.req.param('id');
  const parsed = paymentDecisionSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;

  const row = await c.env.DB.prepare(
    `SELECT p.id, p.registration_id, r.reference_code, r.preferred_language,
            c.title_zh, c.title_en, s.name AS student_name, g.name AS guardian_name, g.email AS guardian_email
     FROM payments p
     JOIN registrations r ON r.id = p.registration_id
     JOIN courses c ON c.id = r.course_id
     JOIN students s ON s.id = r.student_id
     JOIN guardians g ON g.id = r.guardian_id
     WHERE p.id = ? LIMIT 1`,
  )
    .bind(paymentId)
    .first<{
      id: string;
      registration_id: string;
      reference_code: string;
      preferred_language: Language;
      title_zh: string;
      title_en: string;
      student_name: string;
      guardian_name: string;
      guardian_email: string;
    }>();

  if (!row) return c.json({error: 'not_found'}, 404);

  const actor = c.get('adminIdentity')!.email;
  const nowIso = new Date().toISOString();

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE payments SET payment_status = ?, verified_at = ?, verified_by = ?, admin_remarks = ?, updated_at = ? WHERE id = ?`,
    ).bind(d.decision, nowIso, actor, d.adminRemarks, nowIso, paymentId),
    c.env.DB.prepare(
      `UPDATE registrations SET status = ?, updated_at = ? WHERE id = ?`,
    ).bind(d.decision === 'confirmed' ? 'confirmed' : 'rejected', nowIso, row.registration_id),
  ]);

  if (d.sendEmail) {
    const lang: Language = row.preferred_language === 'en' ? 'en' : 'zh-HK';
    await dispatchEmail(c.env.DB, c.env, {
      to: row.guardian_email,
      templateKey: d.decision === 'confirmed' ? 'payment_confirm' : 'payment_reject',
      language: lang,
      payload: {
        referenceCode: row.reference_code,
        studentName: row.student_name,
        guardianName: row.guardian_name,
        courseTitle: lang === 'zh-HK' ? row.title_zh : row.title_en,
        remarks: d.adminRemarks,
      },
      relatedEntityType: 'payment',
      relatedEntityId: paymentId,
    });
  }

  await logAdminActivity(c.env.DB, {
    actorEmail: actor,
    action: d.decision === 'confirmed' ? 'approve_payment' : 'reject_payment',
    entityType: 'payment',
    entityId: paymentId,
    details: {referenceCode: row.reference_code, remarks: d.adminRemarks},
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });

  return c.json({ok: true, status: d.decision, verifiedAt: nowIso});
});

// Central Student Records View
adminRoutes.get('/students', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT
       s.name AS student_name,
       s.school_name,
       l.code AS level_code,
       l.name_zh AS level_name_zh,
       l.name_en AS level_name_en,
       g.name AS guardian_name,
       g.email AS guardian_email,
       g.phone AS guardian_phone,
       g.relationship,
       COUNT(r.id) AS total_registrations,
       SUM(CASE WHEN r.status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed_count,
       MAX(r.submitted_at) AS last_registration_at
     FROM registrations r
     JOIN students s ON s.id = r.student_id
     JOIN school_levels l ON l.id = s.level_id
     JOIN guardians g ON g.id = r.guardian_id
     GROUP BY LOWER(TRIM(s.name)), LOWER(TRIM(g.email))
     ORDER BY last_registration_at DESC`,
  ).all();
  return c.json({students: rows.results ?? []});
});

// CMS Pages
adminRoutes.get('/cms', async (c) => {
  const pages = await c.env.DB.prepare(`SELECT * FROM content_pages ORDER BY slug ASC`).all<{
    id: string;
    slug: string;
    title_zh: string;
    title_en: string;
    sections_json_zh: string;
    sections_json_en: string;
    updated_at: string;
  }>();
  return c.json({
    pages: (pages.results ?? []).map((p) => ({
      id: p.id,
      slug: p.slug,
      titleZh: p.title_zh,
      titleEn: p.title_en,
      sectionsZh: JSON.parse(p.sections_json_zh),
      sectionsEn: JSON.parse(p.sections_json_en),
      updatedAt: p.updated_at,
    })),
  });
});

adminRoutes.put('/cms/:slug', async (c) => {
  const slug = c.req.param('slug');
  const parsed = cmsUpdateSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;

  await c.env.DB.prepare(
    `UPDATE content_pages
     SET title_zh = ?, title_en = ?, sections_json_zh = ?, sections_json_en = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE slug = ?`,
  )
    .bind(d.titleZh, d.titleEn, JSON.stringify(d.sectionsZh), JSON.stringify(d.sectionsEn), slug)
    .run();

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'update_cms_page',
    entityType: 'content_page',
    entityId: slug,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json({ok: true});
});

// FAQs CRUD
adminRoutes.get('/faqs', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM faqs ORDER BY sort_order ASC`).all();
  return c.json({faqs: res.results ?? []});
});

adminRoutes.post('/faqs', async (c) => {
  const parsed = faqUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;
  const id = `faq_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO faqs (id, question_zh, question_en, answer_zh, answer_en, sort_order, is_published) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, d.questionZh, d.questionEn, d.answerZh, d.answerEn, d.sortOrder, d.isPublished ? 1 : 0)
    .run();
  return c.json({id}, 201);
});

adminRoutes.put('/faqs/:id', async (c) => {
  const id = c.req.param('id');
  const parsed = faqUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE faqs SET question_zh = ?, question_en = ?, answer_zh = ?, answer_en = ?, sort_order = ?, is_published = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
  )
    .bind(d.questionZh, d.questionEn, d.answerZh, d.answerEn, d.sortOrder, d.isPublished ? 1 : 0, id)
    .run();
  return c.json({ok: true});
});

adminRoutes.delete('/faqs/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM faqs WHERE id = ?`).bind(c.req.param('id')).run();
  return c.json({ok: true});
});

// Announcements CRUD & Consent-aware Broadcast
adminRoutes.get('/announcements', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM announcements ORDER BY created_at DESC`).all();
  return c.json({announcements: res.results ?? []});
});

adminRoutes.post('/announcements', async (c) => {
  const parsed = announcementUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;
  const id = `ann_${crypto.randomUUID().slice(0, 8)}`;
  const publishedAt = d.isPublished ? new Date().toISOString() : null;
  await c.env.DB.prepare(
    `INSERT INTO announcements (id, title_zh, title_en, body_zh, body_en, category, is_published, published_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, d.titleZh, d.titleEn, d.bodyZh, d.bodyEn, d.category, d.isPublished ? 1 : 0, publishedAt, d.expiresAt)
    .run();
  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'create_announcement',
    entityType: 'announcement',
    entityId: id,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json({id}, 201);
});

adminRoutes.put('/announcements/:id', async (c) => {
  const id = c.req.param('id');
  const parsed = announcementUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({error: 'validation_error', issues: parsed.error.flatten()}, 400);
  const d = parsed.data;
  const publishedAt = d.isPublished ? new Date().toISOString() : null;
  await c.env.DB.prepare(
    `UPDATE announcements SET title_zh = ?, title_en = ?, body_zh = ?, body_en = ?, category = ?, is_published = ?, published_at = COALESCE(published_at, ?), expires_at = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
  )
    .bind(d.titleZh, d.titleEn, d.bodyZh, d.bodyEn, d.category, d.isPublished ? 1 : 0, publishedAt, d.expiresAt, id)
    .run();
  return c.json({ok: true});
});

adminRoutes.delete('/announcements/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM announcements WHERE id = ?`).bind(c.req.param('id')).run();
  return c.json({ok: true});
});

adminRoutes.post('/announcements/:id/broadcast', async (c) => {
  const id = c.req.param('id');
  const ann = await c.env.DB.prepare(`SELECT * FROM announcements WHERE id = ?`).bind(id).first<{
    id: string;
    title_zh: string;
    title_en: string;
    body_zh: string;
    body_en: string;
    category: string;
  }>();
  if (!ann) return c.json({error: 'not_found'}, 404);

  // Only email opted-in guardians for promotional/special course notices; schedule changes notify active registrants
  const isTransactional = ann.category === 'schedule_change';
  const recipients = await c.env.DB.prepare(
    isTransactional
      ? `SELECT DISTINCT g.email, r.preferred_language
         FROM registrations r
         JOIN guardians g ON g.id = r.guardian_id
         WHERE r.status IN ('confirmed', 'awaiting_verification', 'pending_payment')`
      : `SELECT DISTINCT g.email, r.preferred_language
         FROM registrations r
         JOIN guardians g ON g.id = r.guardian_id
         JOIN privacy_consent_records pcr ON pcr.registration_id = r.id
         WHERE pcr.marketing_opt_in = 1`,
  ).all<{email: string; preferred_language: Language}>();

  let sentCount = 0;
  for (const r of recipients.results ?? []) {
    const lang: Language = r.preferred_language === 'en' ? 'en' : 'zh-HK';
    await dispatchEmail(c.env.DB, c.env, {
      to: r.email,
      templateKey: 'special_course_announcement',
      language: lang,
      payload: {
        announcementTitle: lang === 'zh-HK' ? ann.title_zh : ann.title_en,
        announcementBody: lang === 'zh-HK' ? ann.body_zh : ann.body_en,
      },
      relatedEntityType: 'announcement',
      relatedEntityId: ann.id,
    });
    sentCount++;
  }

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'broadcast_announcement',
    entityType: 'announcement',
    entityId: id,
    details: {recipientCount: sentCount, isTransactional},
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });

  return c.json({recipientCount: sentCount});
});

// Enquiries
adminRoutes.get('/enquiries', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM enquiries ORDER BY created_at DESC`).all();
  return c.json({enquiries: res.results ?? []});
});

adminRoutes.patch('/enquiries/:id', async (c) => {
  const id = c.req.param('id');
  const body = (await c.req.json().catch(() => ({}))) as {status?: string; adminNotes?: string};
  await c.env.DB.prepare(
    `UPDATE enquiries SET status = COALESCE(?, status), admin_notes = COALESCE(?, admin_notes) WHERE id = ?`,
  )
    .bind(body.status ?? null, body.adminNotes ?? null, id)
    .run();
  return c.json({ok: true});
});

// Emails, Reminders & Audit Logs
adminRoutes.get('/emails', async (c) => {
  const logs = await c.env.DB.prepare(`SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 100`).all();
  const configured = Boolean(
    c.env.EMAIL_PROVIDER?.trim() && c.env.EMAIL_FROM_ADDRESS?.trim() && c.env.EMAIL_API_TOKEN?.trim(),
  );
  return c.json({logs: logs.results ?? [], emailConfigured: configured});
});

adminRoutes.post('/reminders/run', async (c) => {
  const result = await runScheduledReminders(c.env.DB, c.env);
  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'manual_run_reminders',
    entityType: 'system',
    details: result,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });
  return c.json(result);
});

adminRoutes.get('/audit-logs', async (c) => {
  const logs = await c.env.DB.prepare(`SELECT * FROM admin_activity_logs ORDER BY created_at DESC LIMIT 100`).all();
  return c.json({logs: logs.results ?? []});
});

// Site Settings & Public Media Upload (Logo, Course Images, Payment QR Codes)
adminRoutes.get('/settings', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT key, value_json, updated_at FROM site_settings WHERE key != '_admin_dev_credential'`,
  ).all<{key: string; value_json: string; updated_at: string}>();
  const settings: Record<string, unknown> = {};
  for (const row of rows.results ?? []) {
    settings[row.key] = JSON.parse(row.value_json);
  }
  return c.json({settings});
});

adminRoutes.put('/settings/:key', async (c) => {
  const key = c.req.param('key');
  if (!['branding', 'contact', 'payments', 'general'].includes(key)) {
    return c.json({error: 'invalid_settings_key'}, 400);
  }
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return c.json({error: 'invalid_json'}, 400);
  }

  await c.env.DB.prepare(
    `INSERT INTO site_settings (key, value_json, updated_at)
     VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
  )
    .bind(key, JSON.stringify(body))
    .run();

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'update_site_settings',
    entityType: 'site_settings',
    entityId: key,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });

  return c.json({ok: true});
});

adminRoutes.post('/media/upload', async (c) => {
  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({error: 'invalid_multipart'}, 400);
  const file = formData.get('file');
  const category = String(formData.get('category') || 'general').replace(/[^a-z0-9_-]/gi, '');

  if (!(file instanceof File)) {
    return c.json({error: 'missing_file'}, 400);
  }
  if (!PUBLIC_MEDIA_MIME.has(file.type)) {
    return c.json({error: 'invalid_file_type', message: 'Accepts JPG, PNG, WebP, or SVG.'}, 400);
  }
  if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) {
    return c.json({error: 'invalid_file_size', message: 'Max size 4 MB.'}, 400);
  }

  const ext =
    file.type === 'image/png'
      ? 'png'
      : file.type === 'image/webp'
        ? 'webp'
        : file.type === 'image/svg+xml'
          ? 'svg'
          : 'jpg';
  const r2Key = `public/media/${category}/${crypto.randomUUID()}.${ext}`;
  const buffer = await file.arrayBuffer();

  await c.env.R2.put(r2Key, buffer, {
    httpMetadata: {contentType: file.type},
  });

  await logAdminActivity(c.env.DB, {
    actorEmail: c.get('adminIdentity')!.email,
    action: 'upload_public_media',
    entityType: 'media',
    entityId: r2Key,
    ipHash: await hashIpAddress(getClientIp(c.req.raw)),
  });

  return c.json({r2Key, url: `/api/media/${r2Key}`}, 201);
});
