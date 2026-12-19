export type Language = 'zh-HK' | 'en';

export type CourseType = 'regular' | 'special';
export type EnrolmentStatus = 'open' | 'full' | 'waitlist' | 'closed';
export type SessionStatus = 'scheduled' | 'cancelled' | 'rescheduled';

export type RegistrationStatus =
  | 'pending_payment'
  | 'receipt_submitted'
  | 'awaiting_verification'
  | 'confirmed'
  | 'rejected'
  | 'waitlisted'
  | 'cancelled';

export type PaymentMethod = 'wechat_pay' | 'alipay' | 'fps';
export type PaymentStatus =
  | 'pending'
  | 'receipt_submitted'
  | 'awaiting_verification'
  | 'confirmed'
  | 'rejected'
  | 'cancelled';

export interface SchoolLevel {
  id: string;
  code: string;
  name_zh: string;
  name_en: string;
  sort_order: number;
  is_active: number;
}

export interface Subject {
  id: string;
  code: string;
  name_zh: string;
  name_en: string;
  accent_color: string;
  sort_order: number;
  is_active: number;
}

export interface CourseSession {
  id: string;
  course_id: string;
  session_label_zh: string;
  session_label_en: string;
  start_at: string;
  end_at: string;
  timezone: string;
  status: SessionStatus;
  venue_override_zh: string | null;
  venue_override_en: string | null;
  notes_zh: string | null;
  notes_en: string | null;
}

export interface Course {
  id: string;
  slug: string;
  subject_id: string;
  level_id: string;
  week_number: number;
  session_number: number;
  course_type: CourseType;
  season_tag: string;
  title_zh: string;
  title_en: string;
  description_zh: string;
  description_en: string;
  rationale_zh: string;
  rationale_en: string;
  objectives_zh: string;
  objectives_en: string;
  duration_minutes: number;
  venue_zh: string;
  venue_en: string;
  teacher_info_zh: string;
  teacher_info_en: string;
  fee_hkd: number;
  fee_note_zh: string;
  fee_note_en: string;
  max_capacity: number;
  waitlist_enabled: number;
  enrolment_status: EnrolmentStatus;
  is_published: number;
  is_archived: number;
  image_r2_key: string;
  registration_deadline: string | null;
  payment_deadline_hours: number;
  created_at: string;
  updated_at: string;
  // Joined fields
  subject_code?: string;
  subject_name_zh?: string;
  subject_name_en?: string;
  subject_color?: string;
  level_code?: string;
  level_name_zh?: string;
  level_name_en?: string;
  active_registrations_count?: number;
  sessions?: CourseSession[];
}

export interface Announcement {
  id: string;
  title_zh: string;
  title_en: string;
  body_zh: string;
  body_en: string;
  category: 'general' | 'special_course' | 'schedule_change';
  is_published: number;
  published_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FaqItem {
  id: string;
  question_zh: string;
  question_en: string;
  answer_zh: string;
  answer_en: string;
  sort_order: number;
  is_published: number;
}

export interface SiteSettingsBundle {
  branding: {
    logoR2Key: string;
    brandNameZh: string;
    brandNameEn: string;
    taglineZh: string;
    taglineEn: string;
  };
  contact: {
    addressZh: string;
    addressEn: string;
    email: string;
    phone: string;
    hoursZh: string;
    hoursEn: string;
    socialLinks: {
      facebook: string;
      instagram: string;
      whatsapp: string;
    };
  };
  payments: {
    fps: PaymentMethodConfig;
    alipay: PaymentMethodConfig;
    wechat_pay: PaymentMethodConfig;
    defaultDeadlineHours: number;
  };
  general: {
    defaultLanguage: Language;
    timezone: string;
    calendarDefaultView: string;
    allowWaitlist: boolean;
    dataRetentionDays: number;
    emailNotifications: {
      registrationAck: boolean;
      welcomeEmail: boolean;
      receiptAck: boolean;
      paymentConfirm: boolean;
      paymentReject: boolean;
      classReminders: boolean;
      paymentDeadlineReminders: boolean;
      scheduleChanges: boolean;
      ownerNewRegAlert: boolean;
      ownerEnquiryAlert: boolean;
    };
  };
}

export interface PaymentMethodConfig {
  enabled: boolean;
  accountName: string;
  accountId: string;
  instructionsZh: string;
  instructionsEn: string;
  qrR2Key: string;
}
