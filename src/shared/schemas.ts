import {z} from 'zod';

export const registrationSchema = z.object({
  courseId: z.string().min(1).max(100),
  studentName: z.string().trim().min(2).max(100),
  schoolName: z.string().trim().min(2).max(150),
  levelId: z.string().min(1).max(60),
  guardianName: z.string().trim().min(2).max(100),
  guardianEmail: z.string().trim().email().max(160),
  guardianPhone: z
    .string()
    .trim()
    .min(8)
    .max(24)
    .regex(/^[+0-9\s()-]{8,24}$/),
  relationship: z.string().trim().min(1).max(60),
  preferredLanguage: z.enum(['zh-HK', 'en']).default('zh-HK'),
  paymentMethod: z.enum(['fps', 'alipay', 'wechat_pay']).default('fps'),
  remarks: z.string().trim().max(1000).optional().default(''),
  privacyAcknowledged: z.literal(true),
  guardianConsentAcknowledged: z.literal(true),
  marketingOptIn: z.boolean().optional().default(false),
  turnstileToken: z.string().min(1).max(2048),
});

export const enquirySchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(24).optional().default(''),
  subject: z.string().trim().min(2).max(180),
  message: z.string().trim().min(5).max(2500),
  preferredLanguage: z.enum(['zh-HK', 'en']).default('zh-HK'),
  turnstileToken: z.string().min(1).max(2048),
});

export const courseUpsertSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/),
  subjectId: z.string().min(1).max(60),
  levelId: z.string().min(1).max(60),
  weekNumber: z.coerce.number().int().min(1).max(52),
  sessionNumber: z.coerce.number().int().min(1).max(20),
  courseType: z.enum(['regular', 'special']),
  seasonTag: z.string().trim().max(60).optional().default(''),
  titleZh: z.string().trim().min(2).max(180),
  titleEn: z.string().trim().min(2).max(180),
  descriptionZh: z.string().trim().max(4000).default(''),
  descriptionEn: z.string().trim().max(4000).default(''),
  rationaleZh: z.string().trim().max(4000).default(''),
  rationaleEn: z.string().trim().max(4000).default(''),
  objectivesZh: z.string().trim().max(4000).default(''),
  objectivesEn: z.string().trim().max(4000).default(''),
  durationMinutes: z.coerce.number().int().min(30).max(480).default(90),
  venueZh: z.string().trim().max(240).default(''),
  venueEn: z.string().trim().max(240).default(''),
  teacherInfoZh: z.string().trim().max(400).default(''),
  teacherInfoEn: z.string().trim().max(400).default(''),
  feeHkd: z.coerce.number().int().min(0).max(200000).default(0),
  feeNoteZh: z.string().trim().max(240).default(''),
  feeNoteEn: z.string().trim().max(240).default(''),
  maxCapacity: z.coerce.number().int().min(1).max(200).default(16),
  waitlistEnabled: z.boolean().default(true),
  enrolmentStatus: z.enum(['open', 'full', 'waitlist', 'closed']).default('open'),
  isPublished: z.boolean().default(false),
  isArchived: z.boolean().default(false),
  imageR2Key: z.string().trim().max(260).optional().default(''),
  registrationDeadline: z.string().nullable().optional().default(null),
  paymentDeadlineHours: z.coerce.number().int().min(1).max(720).default(48),
});

export const sessionUpsertSchema = z.object({
  courseId: z.string().min(1).max(100),
  sessionLabelZh: z.string().trim().max(180).default(''),
  sessionLabelEn: z.string().trim().max(180).default(''),
  startAt: z.string().min(10).max(40),
  endAt: z.string().min(10).max(40),
  timezone: z.string().trim().min(3).max(60).default('Asia/Hong_Kong'),
  status: z.enum(['scheduled', 'cancelled', 'rescheduled']).default('scheduled'),
  venueOverrideZh: z.string().trim().max(240).optional().default(''),
  venueOverrideEn: z.string().trim().max(240).optional().default(''),
  notesZh: z.string().trim().max(1000).optional().default(''),
  notesEn: z.string().trim().max(1000).optional().default(''),
});

export const paymentDecisionSchema = z.object({
  decision: z.enum(['confirmed', 'rejected']),
  adminRemarks: z.string().trim().max(1000).optional().default(''),
  sendEmail: z.boolean().optional().default(true),
});

export const registrationUpdateSchema = z.object({
  status: z.enum([
    'pending_payment',
    'receipt_submitted',
    'awaiting_verification',
    'confirmed',
    'rejected',
    'waitlisted',
    'cancelled',
  ]),
  adminNotes: z.string().trim().max(2000).optional().default(''),
});

export const cmsUpdateSchema = z.object({
  titleZh: z.string().trim().min(1).max(200),
  titleEn: z.string().trim().min(1).max(200),
  sectionsZh: z.record(z.string(), z.unknown()),
  sectionsEn: z.record(z.string(), z.unknown()),
});

export const announcementUpsertSchema = z.object({
  titleZh: z.string().trim().min(2).max(200),
  titleEn: z.string().trim().min(2).max(200),
  bodyZh: z.string().trim().min(2).max(5000),
  bodyEn: z.string().trim().min(2).max(5000),
  category: z.enum(['general', 'special_course', 'schedule_change']).default('general'),
  isPublished: z.boolean().default(false),
  expiresAt: z.string().nullable().optional().default(null),
});

export const faqUpsertSchema = z.object({
  questionZh: z.string().trim().min(2).max(300),
  questionEn: z.string().trim().min(2).max(300),
  answerZh: z.string().trim().min(2).max(4000),
  answerEn: z.string().trim().min(2).max(4000),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isPublished: z.boolean().default(true),
});

export const subjectUpsertSchema = z.object({
  code: z.string().trim().min(1).max(20).toUpperCase(),
  nameZh: z.string().trim().min(1).max(80),
  nameEn: z.string().trim().min(1).max(80),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#1E3A8A'),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const levelUpsertSchema = z.object({
  code: z.string().trim().min(1).max(20).toUpperCase(),
  nameZh: z.string().trim().min(1).max(80),
  nameEn: z.string().trim().min(1).max(80),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});
