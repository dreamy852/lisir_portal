import {Hono} from 'hono';
import {registrationSchema} from '../../shared/schemas';
import type {Language} from '../../shared/types';
import {createRateLimitMiddleware, getClientIp} from '../middleware/rateLimit';
import {hashIpAddress} from '../services/audit';
import {dispatchEmail} from '../services/email';
import {verifyTurnstileToken} from '../services/turnstile';
import type {AppVariables, WorkerEnv} from '../types';

export const registrationRoutes = new Hono<{Bindings: WorkerEnv; Variables: AppVariables}>();

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);
const MAX_RECEIPT_BYTES = 8 * 1024 * 1024; // 8 MB

function generateReferenceCode(): string {
  const now = new Date();
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `LSC-${ymd}-${suffix}`;
}

function validateFileMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mimeType === 'application/pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  }
  return false;
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Public registration submission
registrationRoutes.post(
  '/registrations',
  createRateLimitMiddleware('reg_submit', 10, 5 * 60 * 1000),
  async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({error: 'invalid_json'}, 400);
    }

    const parsed = registrationSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: 'validation_error',
          issues: parsed.error.flatten(),
        },
        400,
      );
    }

    const data = parsed.data;
    const ip = getClientIp(c.req.raw);

    // 1. Verify Turnstile
    const turnstile = await verifyTurnstileToken(data.turnstileToken, ip, c.env);
    if (!turnstile.success) {
      return c.json({error: 'turnstile_failed', message: turnstile.error}, 400);
    }

    // 2. Verify course exists, is published, and is open
    const course = await c.env.DB.prepare(
      `SELECT id, title_zh, title_en, fee_hkd, max_capacity, waitlist_enabled, enrolment_status, is_published, is_archived, registration_deadline, payment_deadline_hours
       FROM courses WHERE id = ? LIMIT 1`,
    )
      .bind(data.courseId)
      .first<{
        id: string;
        title_zh: string;
        title_en: string;
        fee_hkd: number;
        max_capacity: number;
        waitlist_enabled: number;
        enrolment_status: string;
        is_published: number;
        is_archived: number;
        registration_deadline: string | null;
        payment_deadline_hours: number;
      }>();

    if (!course || course.is_published !== 1 || course.is_archived === 1) {
      return c.json({error: 'course_not_available', message: 'Course is not published.'}, 404);
    }

    if (course.enrolment_status === 'closed') {
      return c.json({error: 'registration_closed', message: 'Registration for this course is closed.'}, 400);
    }

    if (course.registration_deadline && new Date(course.registration_deadline).getTime() < Date.now()) {
      return c.json({error: 'deadline_passed', message: 'Registration deadline has passed.'}, 400);
    }

    // 3. Duplicate submission prevention (same course + student name + guardian email while active)
    const existingDup = await c.env.DB.prepare(
      `SELECT r.reference_code, r.status
       FROM registrations r
       JOIN students s ON s.id = r.student_id
       JOIN guardians g ON g.id = r.guardian_id
       WHERE r.course_id = ?
         AND LOWER(TRIM(s.name)) = LOWER(TRIM(?))
         AND LOWER(TRIM(g.email)) = LOWER(TRIM(?))
         AND r.status NOT IN ('cancelled', 'rejected')
       LIMIT 1`,
    )
      .bind(data.courseId, data.studentName, data.guardianEmail)
      .first<{reference_code: string; status: string}>();

    if (existingDup) {
      return c.json(
        {
          error: 'duplicate_registration',
          message: 'An active registration already exists for this student and course.',
          referenceCode: existingDup.reference_code,
        },
        409,
      );
    }

    // 4. Capacity & Waitlist check
    const countRow = await c.env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM registrations
       WHERE course_id = ? AND status IN ('pending_payment', 'receipt_submitted', 'awaiting_verification', 'confirmed')`,
    )
      .bind(data.courseId)
      .first<{cnt: number}>();
    const activeCount = countRow?.cnt ?? 0;

    let initialStatus: 'pending_payment' | 'waitlisted' = 'pending_payment';
    if (course.enrolment_status === 'full' && course.waitlist_enabled !== 1) {
      return c.json({error: 'course_full', message: 'Course capacity is full.'}, 409);
    }
    if (course.enrolment_status === 'waitlist' || activeCount >= course.max_capacity) {
      if (course.waitlist_enabled !== 1) {
        return c.json({error: 'course_full', message: 'Course capacity is full.'}, 409);
      }
      initialStatus = 'waitlisted';
    }

    // 5. Create normalised student, guardian, registration, privacy consent, and payment records
    const studentId = `stu_${crypto.randomUUID()}`;
    const guardianId = `grd_${crypto.randomUUID()}`;
    const registrationId = `reg_${crypto.randomUUID()}`;
    const consentId = `prv_${crypto.randomUUID()}`;
    const paymentId = `pay_${crypto.randomUUID()}`;
    const referenceCode = generateReferenceCode();
    const ipHash = await hashIpAddress(ip);
    const userAgent = (c.req.header('User-Agent') || '').slice(0, 240);
    const paymentDeadlineAt = new Date(
      Date.now() + (course.payment_deadline_hours || 48) * 3600 * 1000,
    ).toISOString();

    // Check if guardian previously registered (for welcome email)
    const priorGuardian = await c.env.DB.prepare(
      `SELECT id FROM guardians WHERE LOWER(email) = LOWER(?) LIMIT 1`,
    )
      .bind(data.guardianEmail)
      .first();

    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO students (id, name, school_name, level_id) VALUES (?, ?, ?, ?)`,
      ).bind(studentId, data.studentName, data.schoolName, data.levelId),
      c.env.DB.prepare(
        `INSERT INTO guardians (id, name, email, phone, relationship) VALUES (?, ?, ?, ?, ?)`,
      ).bind(guardianId, data.guardianName, data.guardianEmail.toLowerCase(), data.guardianPhone, data.relationship),
      c.env.DB.prepare(
        `INSERT INTO registrations (id, reference_code, course_id, student_id, guardian_id, preferred_language, status, remarks)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        registrationId,
        referenceCode,
        data.courseId,
        studentId,
        guardianId,
        data.preferredLanguage,
        initialStatus,
        data.remarks,
      ),
      c.env.DB.prepare(
        `INSERT INTO privacy_consent_records (id, registration_id, privacy_acknowledged, guardian_consent_acknowledged, marketing_opt_in, policy_version, ip_hash, user_agent)
         VALUES (?, ?, 1, 1, ?, 'draft-v1', ?, ?)`,
      ).bind(consentId, registrationId, data.marketingOptIn ? 1 : 0, ipHash, userAgent),
      c.env.DB.prepare(
        `INSERT INTO payments (id, registration_id, payment_method, expected_amount_hkd, payment_status, payment_deadline_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).bind(
        paymentId,
        registrationId,
        data.paymentMethod,
        course.fee_hkd,
        initialStatus === 'waitlisted' ? 'pending' : 'pending',
        paymentDeadlineAt,
      ),
    ]);

    // 6. Transactional email logging / dispatch (never blocks or fails registration if unconfigured)
    const generalRow = await c.env.DB.prepare(
      `SELECT value_json FROM site_settings WHERE key = 'general'`,
    ).first<{value_json: string}>();
    const general = generalRow ? JSON.parse(generalRow.value_json) : {};
    const toggles = general.emailNotifications ?? {};

    const courseTitle = data.preferredLanguage === 'zh-HK' ? course.title_zh : course.title_en;

    if (toggles.registrationAck !== false) {
      await dispatchEmail(c.env.DB, c.env, {
        to: data.guardianEmail.toLowerCase(),
        templateKey: 'registration_ack',
        language: data.preferredLanguage as Language,
        payload: {
          referenceCode,
          studentName: data.studentName,
          guardianName: data.guardianName,
          courseTitle,
        },
        relatedEntityType: 'registration',
        relatedEntityId: registrationId,
      });
    }

    if (!priorGuardian && toggles.welcomeEmail !== false) {
      await dispatchEmail(c.env.DB, c.env, {
        to: data.guardianEmail.toLowerCase(),
        templateKey: 'welcome',
        language: data.preferredLanguage as Language,
        payload: {
          studentName: data.studentName,
          guardianName: data.guardianName,
        },
        relatedEntityType: 'registration',
        relatedEntityId: registrationId,
      });
    }

    const ownerEmail = c.env.OWNER_NOTIFICATION_EMAIL?.trim();
    if (ownerEmail && toggles.ownerNewRegAlert !== false) {
      await dispatchEmail(c.env.DB, c.env, {
        to: ownerEmail,
        templateKey: 'owner_new_reg',
        language: 'en',
        payload: {
          referenceCode,
          studentName: data.studentName,
          guardianName: data.guardianName,
          courseTitle: course.title_en,
          remarks: data.remarks,
        },
        relatedEntityType: 'registration',
        relatedEntityId: registrationId,
      });
    }

    return c.json(
      {
        registrationId,
        referenceCode,
        status: initialStatus,
        paymentDeadlineAt,
        expectedAmountHkd: course.fee_hkd,
      },
      201,
    );
  },
);

// Public status lookup (requires BOTH reference code AND guardian email)
registrationRoutes.get(
  '/registrations/status',
  createRateLimitMiddleware('reg_status', 25, 5 * 60 * 1000),
  async (c) => {
    const ref = c.req.query('ref')?.trim();
    const email = c.req.query('email')?.trim().toLowerCase();

    if (!ref || !email) {
      return c.json({error: 'missing_credentials', message: 'Reference number and guardian email are required.'}, 400);
    }

    const row = await c.env.DB.prepare(
      `SELECT
         r.id,
         r.reference_code,
         r.status AS registration_status,
         r.preferred_language,
         r.submitted_at,
         c.id AS course_id,
         c.slug AS course_slug,
         c.title_zh AS course_title_zh,
         c.title_en AS course_title_en,
         c.fee_hkd,
         c.fee_note_zh,
         c.fee_note_en,
         s.name AS student_name,
         p.id AS payment_id,
         p.payment_method,
         p.payment_status,
         p.payment_deadline_at,
         p.verified_at,
         p.admin_remarks
       FROM registrations r
       JOIN courses c ON c.id = r.course_id
       JOIN students s ON s.id = r.student_id
       JOIN guardians g ON g.id = r.guardian_id
       JOIN payments p ON p.registration_id = r.id
       WHERE UPPER(r.reference_code) = UPPER(?) AND LOWER(g.email) = LOWER(?)
       LIMIT 1`,
    )
      .bind(ref, email)
      .first();

    if (!row) {
      return c.json({error: 'not_found', message: 'No matching registration found.'}, 404);
    }

    const files = await c.env.DB.prepare(
      `SELECT id, original_filename, mime_type, file_size_bytes, uploaded_at
       FROM receipt_files WHERE payment_id = ? ORDER BY uploaded_at DESC`,
    )
      .bind((row as {payment_id: string}).payment_id)
      .all();

    return c.json({
      registration: row,
      receipts: files.results ?? [],
    });
  },
);

// Public receipt upload (JPG, PNG, PDF -> Private R2 object storage; never auto-confirms)
registrationRoutes.post(
  '/registrations/:referenceCode/receipt',
  createRateLimitMiddleware('receipt_upload', 10, 5 * 60 * 1000),
  async (c) => {
    const referenceCode = c.req.param('referenceCode').trim();
    const formData = await c.req.formData().catch(() => null);
    if (!formData) {
      return c.json({error: 'invalid_multipart', message: 'Expected multipart form data.'}, 400);
    }

    const guardianEmail = String(formData.get('email') || '').trim().toLowerCase();
    const paymentMethodRaw = String(formData.get('paymentMethod') || '').trim();
    const fileEntry = formData.get('file');

    if (!guardianEmail || !(fileEntry instanceof File)) {
      return c.json(
        {error: 'missing_fields', message: 'Guardian email and receipt file are required.'},
        400,
      );
    }

    // Verify ownership via reference code + guardian email
    const reg = await c.env.DB.prepare(
      `SELECT
         r.id AS registration_id,
         r.reference_code,
         r.status AS registration_status,
         r.preferred_language,
         c.title_zh,
         c.title_en,
         s.name AS student_name,
         g.name AS guardian_name,
         g.email AS guardian_email,
         p.id AS payment_id
       FROM registrations r
       JOIN courses c ON c.id = r.course_id
       JOIN students s ON s.id = r.student_id
       JOIN guardians g ON g.id = r.guardian_id
       JOIN payments p ON p.registration_id = r.id
       WHERE UPPER(r.reference_code) = UPPER(?) AND LOWER(g.email) = LOWER(?)
       LIMIT 1`,
    )
      .bind(referenceCode, guardianEmail)
      .first<{
        registration_id: string;
        reference_code: string;
        registration_status: string;
        preferred_language: Language;
        title_zh: string;
        title_en: string;
        student_name: string;
        guardian_name: string;
        guardian_email: string;
        payment_id: string;
      }>();

    if (!reg) {
      return c.json({error: 'not_found', message: 'Registration record not found.'}, 404);
    }

    if (reg.registration_status === 'cancelled') {
      return c.json({error: 'registration_cancelled', message: 'Cannot upload receipt for a cancelled registration.'}, 400);
    }

    if (!ALLOWED_MIME_TYPES.has(fileEntry.type)) {
      return c.json(
        {error: 'invalid_file_type', message: 'Only JPG, PNG, or PDF files are accepted.'},
        400,
      );
    }

    if (fileEntry.size <= 0 || fileEntry.size > MAX_RECEIPT_BYTES) {
      return c.json(
        {error: 'invalid_file_size', message: 'File size must be between 1 byte and 8 MB.'},
        400,
      );
    }

    const buffer = await fileEntry.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (!validateFileMagicBytes(bytes, fileEntry.type)) {
      return c.json(
        {error: 'invalid_file_signature', message: 'Uploaded file contents do not match its declared type.'},
        400,
      );
    }

    const ext = fileEntry.type === 'application/pdf' ? 'pdf' : fileEntry.type === 'image/png' ? 'png' : 'jpg';
    // Randomized private R2 key — never publicly exposed
    const r2Key = `private/receipts/${reg.registration_id}/${crypto.randomUUID()}.${ext}`;
    const sha256Hash = await computeSha256Hex(buffer);

    await c.env.R2.put(r2Key, buffer, {
      httpMetadata: {
        contentType: fileEntry.type,
      },
      customMetadata: {
        registrationId: reg.registration_id,
        referenceCode: reg.reference_code,
      },
    });

    const chosenMethod =
      paymentMethodRaw === 'wechat_pay' || paymentMethodRaw === 'alipay' || paymentMethodRaw === 'fps'
        ? paymentMethodRaw
        : null;

    const receiptId = `rcp_${crypto.randomUUID()}`;
    const sanitizedName = fileEntry.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || `receipt.${ext}`;

    const statements = [
      c.env.DB.prepare(
        `INSERT INTO receipt_files (id, payment_id, r2_object_key, original_filename, mime_type, file_size_bytes, sha256_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(receiptId, reg.payment_id, r2Key, sanitizedName, fileEntry.type, fileEntry.size, sha256Hash),
      c.env.DB.prepare(
        `UPDATE payments
         SET payment_status = 'awaiting_verification',
             payment_method = COALESCE(?, payment_method),
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`,
      ).bind(chosenMethod, reg.payment_id),
      c.env.DB.prepare(
        `UPDATE registrations
         SET status = 'awaiting_verification',
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`,
      ).bind(reg.registration_id),
    ];

    await c.env.DB.batch(statements);

    // Send receipt acknowledgement email
    await dispatchEmail(c.env.DB, c.env, {
      to: reg.guardian_email,
      templateKey: 'receipt_ack',
      language: reg.preferred_language,
      payload: {
        referenceCode: reg.reference_code,
        guardianName: reg.guardian_name,
        studentName: reg.student_name,
        courseTitle: reg.preferred_language === 'zh-HK' ? reg.title_zh : reg.title_en,
      },
      relatedEntityType: 'payment',
      relatedEntityId: reg.payment_id,
    });

    return c.json(
      {
        receiptId,
        paymentStatus: 'awaiting_verification',
        registrationStatus: 'awaiting_verification',
        uploadedFilename: sanitizedName,
      },
      201,
    );
  },
);
