import type {Language} from '../../shared/types';
import type {WorkerEnv} from '../types';
import {dispatchEmail} from './email';

interface GeneralSettings {
  emailNotifications?: {
    classReminders?: boolean;
    paymentDeadlineReminders?: boolean;
  };
}

function formatHktDateTime(isoUtc: string, lang: Language): string {
  return new Intl.DateTimeFormat(lang === 'zh-HK' ? 'zh-HK' : 'en-HK', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(isoUtc));
}

export async function runScheduledReminders(
  db: D1Database,
  env: WorkerEnv,
  nowDate: Date = new Date(),
): Promise<{classRemindersProcessed: number; paymentRemindersProcessed: number}> {
  const settingsRow = await db
    .prepare(`SELECT value_json FROM site_settings WHERE key = 'general'`)
    .first<{value_json: string}>();
  const general = settingsRow ? (JSON.parse(settingsRow.value_json) as GeneralSettings) : {};
  const toggles = general.emailNotifications ?? {};

  let classCount = 0;
  let paymentCount = 0;

  // 1. Upcoming class reminders (sessions starting between now and +24 hours)
  if (toggles.classReminders !== false) {
    const windowStart = nowDate.toISOString();
    const windowEnd = new Date(nowDate.getTime() + 24 * 3600 * 1000).toISOString();
    const windowKey = windowStart.slice(0, 10);

    const upcomingRows = await db
      .prepare(
        `SELECT
           cs.id as session_id,
           cs.start_at,
           cs.venue_override_zh,
           cs.venue_override_en,
           c.title_zh,
           c.title_en,
           c.venue_zh,
           c.venue_en,
           r.id as registration_id,
           r.preferred_language,
           s.name as student_name,
           g.name as guardian_name,
           g.email as guardian_email
         FROM course_sessions cs
         JOIN courses c ON c.id = cs.course_id
         JOIN registrations r ON r.course_id = c.id
         JOIN students s ON s.id = r.student_id
         JOIN guardians g ON g.id = r.guardian_id
         WHERE cs.status = 'scheduled'
           AND c.is_published = 1
           AND r.status = 'confirmed'
           AND cs.start_at >= ?
           AND cs.start_at <= ?`,
      )
      .bind(windowStart, windowEnd)
      .all<{
        session_id: string;
        start_at: string;
        venue_override_zh: string | null;
        venue_override_en: string | null;
        title_zh: string;
        title_en: string;
        venue_zh: string;
        venue_en: string;
        registration_id: string;
        preferred_language: Language;
        student_name: string;
        guardian_name: string;
        guardian_email: string;
      }>();

    for (const row of upcomingRows.results ?? []) {
      const existing = await db
        .prepare(
          `SELECT id FROM reminder_dispatches
           WHERE reminder_type = 'class_reminder'
             AND target_entity_type = 'registration_session'
             AND target_entity_id = ?
             AND window_key = ?`,
        )
        .bind(`${row.registration_id}:${row.session_id}`, windowKey)
        .first();
      if (existing) continue;

      const lang: Language = row.preferred_language === 'en' ? 'en' : 'zh-HK';
      await dispatchEmail(db, env, {
        to: row.guardian_email,
        templateKey: 'class_reminder',
        language: lang,
        payload: {
          studentName: row.student_name,
          guardianName: row.guardian_name,
          courseTitle: lang === 'zh-HK' ? row.title_zh : row.title_en,
          sessionTime: formatHktDateTime(row.start_at, lang),
          venue:
            lang === 'zh-HK'
              ? row.venue_override_zh || row.venue_zh
              : row.venue_override_en || row.venue_en,
        },
        relatedEntityType: 'registration',
        relatedEntityId: row.registration_id,
      });

      await db
        .prepare(
          `INSERT INTO reminder_dispatches (id, reminder_type, target_entity_type, target_entity_id, window_key)
           VALUES (?, 'class_reminder', 'registration_session', ?, ?)`,
        )
        .bind(`rem_${crypto.randomUUID()}`, `${row.registration_id}:${row.session_id}`, windowKey)
        .run();
      classCount++;
    }
  }

  // 2. Payment deadline reminders (pending payments due within next 12 hours)
  if (toggles.paymentDeadlineReminders !== false) {
    const windowStart = nowDate.toISOString();
    const windowEnd = new Date(nowDate.getTime() + 12 * 3600 * 1000).toISOString();
    const windowKey = windowStart.slice(0, 10);

    const pendingRows = await db
      .prepare(
        `SELECT
           p.id as payment_id,
           r.id as registration_id,
           r.reference_code,
           r.preferred_language,
           c.title_zh,
           c.title_en,
           g.name as guardian_name,
           g.email as guardian_email
         FROM payments p
         JOIN registrations r ON r.id = p.registration_id
         JOIN courses c ON c.id = r.course_id
         JOIN guardians g ON g.id = r.guardian_id
         WHERE p.payment_status = 'pending'
           AND r.status = 'pending_payment'
           AND p.payment_deadline_at IS NOT NULL
           AND p.payment_deadline_at >= ?
           AND p.payment_deadline_at <= ?`,
      )
      .bind(windowStart, windowEnd)
      .all<{
        payment_id: string;
        registration_id: string;
        reference_code: string;
        preferred_language: Language;
        title_zh: string;
        title_en: string;
        guardian_name: string;
        guardian_email: string;
      }>();

    for (const row of pendingRows.results ?? []) {
      const existing = await db
        .prepare(
          `SELECT id FROM reminder_dispatches
           WHERE reminder_type = 'payment_deadline'
             AND target_entity_type = 'payment'
             AND target_entity_id = ?
             AND window_key = ?`,
        )
        .bind(row.payment_id, windowKey)
        .first();
      if (existing) continue;

      const lang: Language = row.preferred_language === 'en' ? 'en' : 'zh-HK';
      await dispatchEmail(db, env, {
        to: row.guardian_email,
        templateKey: 'payment_deadline_reminder',
        language: lang,
        payload: {
          referenceCode: row.reference_code,
          guardianName: row.guardian_name,
          courseTitle: lang === 'zh-HK' ? row.title_zh : row.title_en,
        },
        relatedEntityType: 'payment',
        relatedEntityId: row.payment_id,
      });

      await db
        .prepare(
          `INSERT INTO reminder_dispatches (id, reminder_type, target_entity_type, target_entity_id, window_key)
           VALUES (?, 'payment_deadline', 'payment', ?, ?)`,
        )
        .bind(`rem_${crypto.randomUUID()}`, row.payment_id, windowKey)
        .run();
      paymentCount++;
    }
  }

  return {
    classRemindersProcessed: classCount,
    paymentRemindersProcessed: paymentCount,
  };
}
