-- Migration: 0001_initial_schema
-- Li Sir Classroom (李Sir教室) — Normalised Cloudflare D1 Schema
-- All timestamps are stored as ISO-8601 UTC strings; Asia/Hong_Kong timezone handling is explicit.

PRAGMA foreign_keys = ON;

-- 1. School Levels (Extensible: S4, S5, S6, or future levels)
CREATE TABLE IF NOT EXISTS school_levels (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_zh TEXT NOT NULL,
  name_en TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 2. Subjects (Extensible: Mathematics, Physics, or future subjects)
CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_zh TEXT NOT NULL,
  name_en TEXT NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#1E3A8A',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 3. Courses (Course definition separated from individual scheduled class sessions)
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  level_id TEXT NOT NULL REFERENCES school_levels(id) ON DELETE RESTRICT,
  week_number INTEGER NOT NULL DEFAULT 1,
  session_number INTEGER NOT NULL DEFAULT 1,
  course_type TEXT NOT NULL CHECK (course_type IN ('regular', 'special')) DEFAULT 'regular',
  season_tag TEXT DEFAULT '',
  title_zh TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_zh TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  rationale_zh TEXT NOT NULL DEFAULT '',
  rationale_en TEXT NOT NULL DEFAULT '',
  objectives_zh TEXT NOT NULL DEFAULT '',
  objectives_en TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 90,
  venue_zh TEXT NOT NULL DEFAULT '',
  venue_en TEXT NOT NULL DEFAULT '',
  teacher_info_zh TEXT NOT NULL DEFAULT '',
  teacher_info_en TEXT NOT NULL DEFAULT '',
  fee_hkd INTEGER NOT NULL DEFAULT 0,
  fee_note_zh TEXT NOT NULL DEFAULT '',
  fee_note_en TEXT NOT NULL DEFAULT '',
  max_capacity INTEGER NOT NULL DEFAULT 16,
  waitlist_enabled INTEGER NOT NULL DEFAULT 1,
  enrolment_status TEXT NOT NULL CHECK (enrolment_status IN ('open', 'full', 'waitlist', 'closed')) DEFAULT 'open',
  is_published INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  image_r2_key TEXT DEFAULT '',
  registration_deadline TEXT DEFAULT NULL,
  payment_deadline_hours INTEGER NOT NULL DEFAULT 48,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_courses_published ON courses(is_published, is_archived, subject_id, level_id);
CREATE INDEX IF NOT EXISTS idx_courses_type ON courses(course_type);

-- 4. Course Sessions (Individual scheduled physical class sessions)
CREATE TABLE IF NOT EXISTS course_sessions (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  session_label_zh TEXT NOT NULL DEFAULT '',
  session_label_en TEXT NOT NULL DEFAULT '',
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Hong_Kong',
  status TEXT NOT NULL CHECK (status IN ('scheduled', 'cancelled', 'rescheduled')) DEFAULT 'scheduled',
  venue_override_zh TEXT DEFAULT '',
  venue_override_en TEXT DEFAULT '',
  notes_zh TEXT DEFAULT '',
  notes_en TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_course ON course_sessions(course_id, start_at);
CREATE INDEX IF NOT EXISTS idx_sessions_start ON course_sessions(start_at, status);

-- 5. Students (Minimal data only: no HKID, no exact DOB, no home address)
CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  school_name TEXT NOT NULL,
  level_id TEXT NOT NULL REFERENCES school_levels(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_students_name ON students(name);

-- 6. Guardians
CREATE TABLE IF NOT EXISTS guardians (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  relationship TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_guardians_email ON guardians(email);

-- 7. Registrations
CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  reference_code TEXT NOT NULL UNIQUE,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  guardian_id TEXT NOT NULL REFERENCES guardians(id) ON DELETE RESTRICT,
  preferred_language TEXT NOT NULL CHECK (preferred_language IN ('zh-HK', 'en')) DEFAULT 'zh-HK',
  status TEXT NOT NULL CHECK (
    status IN (
      'pending_payment',
      'receipt_submitted',
      'awaiting_verification',
      'confirmed',
      'rejected',
      'waitlisted',
      'cancelled'
    )
  ) DEFAULT 'pending_payment',
  remarks TEXT NOT NULL DEFAULT '',
  admin_notes TEXT NOT NULL DEFAULT '',
  submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_registrations_course ON registrations(course_id, status);
CREATE INDEX IF NOT EXISTS idx_registrations_ref ON registrations(reference_code);
CREATE INDEX IF NOT EXISTS idx_registrations_submitted ON registrations(submitted_at DESC);

-- 8. Privacy Consent Records (Audit trail for minor consent & PICS acknowledgement)
CREATE TABLE IF NOT EXISTS privacy_consent_records (
  id TEXT PRIMARY KEY,
  registration_id TEXT NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  privacy_acknowledged INTEGER NOT NULL CHECK (privacy_acknowledged IN (0, 1)),
  guardian_consent_acknowledged INTEGER NOT NULL CHECK (guardian_consent_acknowledged IN (0, 1)),
  marketing_opt_in INTEGER NOT NULL DEFAULT 0 CHECK (marketing_opt_in IN (0, 1)),
  policy_version TEXT NOT NULL DEFAULT 'draft-v1',
  ip_hash TEXT DEFAULT '',
  user_agent TEXT DEFAULT '',
  consented_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 9. Payments (Manual verification records; never store card/credential data)
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  registration_id TEXT NOT NULL UNIQUE REFERENCES registrations(id) ON DELETE CASCADE,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('wechat_pay', 'alipay', 'fps')) DEFAULT 'fps',
  expected_amount_hkd INTEGER NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL CHECK (
    payment_status IN ('pending', 'receipt_submitted', 'awaiting_verification', 'confirmed', 'rejected', 'cancelled')
  ) DEFAULT 'pending',
  payment_deadline_at TEXT DEFAULT NULL,
  verified_at TEXT DEFAULT NULL,
  verified_by TEXT DEFAULT NULL,
  admin_remarks TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(payment_status);

-- 10. Receipt Files (Metadata only; actual file stored privately in R2, never as BLOB)
CREATE TABLE IF NOT EXISTS receipt_files (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  r2_object_key TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  sha256_hash TEXT NOT NULL,
  uploaded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_receipt_files_payment ON receipt_files(payment_id);

-- 11. Content Pages (CMS — separate editable Chinese and English fields)
CREATE TABLE IF NOT EXISTS content_pages (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title_zh TEXT NOT NULL,
  title_en TEXT NOT NULL,
  sections_json_zh TEXT NOT NULL,
  sections_json_en TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 12. Announcements
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title_zh TEXT NOT NULL,
  title_en TEXT NOT NULL,
  body_zh TEXT NOT NULL,
  body_en TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('general', 'special_course', 'schedule_change')) DEFAULT 'general',
  is_published INTEGER NOT NULL DEFAULT 0,
  published_at TEXT DEFAULT NULL,
  expires_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_announcements_pub ON announcements(is_published, published_at DESC);

-- 13. FAQs
CREATE TABLE IF NOT EXISTS faqs (
  id TEXT PRIMARY KEY,
  question_zh TEXT NOT NULL,
  question_en TEXT NOT NULL,
  answer_zh TEXT NOT NULL,
  answer_en TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 14. Enquiries (Contact Us form submissions)
CREATE TABLE IF NOT EXISTS enquiries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  preferred_language TEXT NOT NULL CHECK (preferred_language IN ('zh-HK', 'en')) DEFAULT 'zh-HK',
  status TEXT NOT NULL CHECK (status IN ('new', 'reviewed', 'replied', 'archived')) DEFAULT 'new',
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_enquiries_created ON enquiries(created_at DESC);

-- 15. Site Settings (Key-value JSON store for logo, contact, payment config, email/reminder toggles)
CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 16. Email Logs (Safe logging of transactional/notification attempts)
CREATE TABLE IF NOT EXISTS email_logs (
  id TEXT PRIMARY KEY,
  recipient_email TEXT NOT NULL,
  template_key TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('zh-HK', 'en')) DEFAULT 'zh-HK',
  subject TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('logged_unconfigured', 'sent', 'failed')) DEFAULT 'logged_unconfigured',
  provider TEXT NOT NULL DEFAULT '',
  error_message TEXT NOT NULL DEFAULT '',
  related_entity_type TEXT DEFAULT '',
  related_entity_id TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_email_logs_created ON email_logs(created_at DESC);

-- 17. Admin Activity Logs (Audit trail)
CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  details_json TEXT NOT NULL DEFAULT '{}',
  ip_hash TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON admin_activity_logs(created_at DESC);

-- 18. Reminder Dispatches (Prevents duplicate Cron notifications)
CREATE TABLE IF NOT EXISTS reminder_dispatches (
  id TEXT PRIMARY KEY,
  reminder_type TEXT NOT NULL,
  target_entity_type TEXT NOT NULL,
  target_entity_id TEXT NOT NULL,
  window_key TEXT NOT NULL,
  sent_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(reminder_type, target_entity_type, target_entity_id, window_key)
);
