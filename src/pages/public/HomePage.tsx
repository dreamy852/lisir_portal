import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {ArrowRight, CalendarDays, ChevronRight, MapPin, Phone, Mail, Clock} from 'lucide-react';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {formatHktDate, formatHktTimeRange} from '../../lib/format';
import type {Course} from '../../shared/types';
import {BrandLogo} from '../../components/common/BrandLogo';
import {PageMeta} from '../../components/common/PageMeta';
import {GENERATED_IMAGES, ResilientImage} from '../../components/common/ResilientImage';
import {CourseCard} from '../../components/courses/CourseCard';
import {Button} from '../../components/ui/button';

interface CalendarEventRow {
  id: string;
  slug: string;
  title_zh: string;
  title_en: string;
  session_label_zh: string;
  session_label_en: string;
  start_at: string;
  end_at: string;
  course_type: 'regular' | 'special';
  season_tag: string;
  subject_name_zh: string;
  subject_name_en: string;
  level_name_zh: string;
  level_name_en: string;
  venue_zh: string;
  venue_en: string;
  session_status: string;
}

export function HomePage() {
  const {t} = useTranslation();
  const {lang, pages, announcements, settings} = useSite();
  const [courses, setCourses] = useState<Course[]>([]);
  const [upcoming, setUpcoming] = useState<CalendarEventRow[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{courses: Course[]}>('/api/public/courses'),
      apiFetch<{events: CalendarEventRow[]}>('/api/public/calendar'),
    ])
      .then(([coursesRes, calRes]) => {
        if (!active) return;
        setCourses(coursesRes.courses.slice(0, 3));
        const now = Date.now();
        const future = calRes.events.filter((e) => new Date(e.end_at).getTime() >= now);
        setUpcoming((future.length > 0 ? future : calRes.events).slice(0, 5));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const homePage = pages.home;
  const sec = (lang === 'zh-HK' ? homePage?.sectionsZh : homePage?.sectionsEn) as
    | {
        heroKicker?: string;
        heroHeadline?: string;
        heroSubheadline?: string;
        heroCtaPrimary?: string;
        heroCtaSecondary?: string;
        philosophyLead?: string;
        whyTitle?: string;
        whyItems?: Array<{title: string; description: string}>;
      }
    | undefined;

  const contact = settings?.contact;

  return (
    <>
      <PageMeta
        titleZh={homePage?.titleZh || '李Sir教室 Li Sir Classroom｜中學數學及物理面授課程'}
        titleEn={homePage?.titleEn || 'Li Sir Classroom | Secondary Mathematics & Physics'}
        descriptionZh="李Sir教室專注中四至中六數學及物理實體面授教學，提供公開課程時間表、網上報名及收據提交。"
        descriptionEn="Li Sir Classroom is a physical face-to-face tutorial centre for Secondary 4–6 Mathematics and Physics."
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'EducationalOrganization',
          name: 'Li Sir Classroom 李Sir教室',
          description:
            'Physical face-to-face secondary tutorial centre for Mathematics and Physics (S4–S6).',
        }}
      />

      {/* 1. Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="flex items-center gap-3">
                <BrandLogo size="md" />
                <span className="text-xs font-semibold tracking-wide text-blue-900">
                  {sec?.heroKicker || t('common.inPersonNotice')}
                </span>
              </div>

              <h1 className="font-display font-bold tracking-tight text-slate-900 text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.18]">
                {sec?.heroHeadline ||
                  (lang === 'zh-HK'
                    ? '以清晰物理思維與嚴謹數學推演，建立穩固高中根基'
                    : 'Building Rigorous Mathematical Reasoning & Physical Intuition in Person')}
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                {sec?.heroSubheadline ||
                  (lang === 'zh-HK'
                    ? '李Sir教室專注中學數學及物理面授課堂，強調概念理解、解題邏輯與即時堂上指導。'
                    : 'Li Sir Classroom is a dedicated face-to-face tutorial centre for Secondary 4–6 Mathematics and Physics.')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg">
                  <Link to="/calendar">
                    <CalendarDays className="h-4 w-4" />
                    {sec?.heroCtaPrimary || t('home.openCalendar')}
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/courses">
                    {sec?.heroCtaSecondary || t('home.viewAllCourses')}
                  </Link>
                </Button>
              </div>

              <div className="pt-2">
                <Link
                  to="/registration-status"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-900 hover:underline"
                >
                  {t('home.statusCheckBtn')}
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 flex">
              <div className="w-full rounded-lg border border-slate-200 overflow-hidden bg-slate-100 min-h-[260px]">
                <ResilientImage
                  src={GENERATED_IMAGES.heroClassroom}
                  alt={lang === 'zh-HK' ? '李Sir教室面授課室環境' : 'Li Sir Classroom physical study room'}
                  fallbackTitle="Li Sir Classroom 李Sir教室"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Announcements & Special Course Notices */}
      {announcements.length > 0 && (
        <section className="bg-slate-50 border-b border-slate-200">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {t('home.announcementsTitle')}
              </h2>
              <Link to="/calendar" className="text-sm font-medium text-blue-900 hover:underline whitespace-nowrap">
                {t('home.openCalendar')}
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {announcements.slice(0, 2).map((ann) => (
                <article key={ann.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-blue-900">
                      {ann.category === 'special_course'
                        ? t('common.specialCourse')
                        : ann.category === 'schedule_change'
                          ? t('calendar.rescheduledTag')
                          : lang === 'zh-HK'
                            ? '教室公告'
                            : 'Announcement'}
                    </span>
                    {ann.published_at && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{formatHktDate(ann.published_at, lang)}</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display font-semibold text-base text-slate-900">
                    {lang === 'zh-HK' ? ann.title_zh : ann.title_en}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {lang === 'zh-HK' ? ann.body_zh : ann.body_en}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. Philosophy & Editorial Numbered Reasons */}
      <section className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold tracking-wide text-blue-900">
                {t('nav.philosophy')}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
                {sec?.whyTitle ||
                  (lang === 'zh-HK' ? '為何選擇李Sir教室面授課堂' : 'Why Study at Li Sir Classroom')}
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">{sec?.philosophyLead}</p>
              <div className="pt-2">
                <Button asChild variant="outline">
                  <Link to="/philosophy">
                    {t('home.learnPhilosophy')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-slate-200 border-t border-b border-slate-200">
              {(sec?.whyItems ?? []).map((item, idx) => (
                <div key={idx} className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-baseline">
                  <span className="sm:col-span-1 font-mono-tabular text-sm font-semibold text-blue-900">
                    0{idx + 1}.
                  </span>
                  <div className="sm:col-span-11 space-y-1">
                    <h3 className="font-display font-semibold text-base text-slate-900">{item.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Featured Courses */}
      <section className="bg-slate-50 border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                {t('home.featuredTitle')}
              </h2>
              <p className="text-sm sm:text-base text-slate-600">{t('home.featuredSubtitle')}</p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/courses">
                {t('home.viewAllCourses')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          {loadingData ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-80 rounded-lg border border-slate-200 bg-white animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Upcoming Classes Schedule Preview */}
      <section className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                {t('home.upcomingTitle')}
              </h2>
              <p className="text-sm sm:text-base text-slate-600">{t('home.upcomingSubtitle')}</p>
            </div>
            <Button asChild>
              <Link to="/calendar">
                <CalendarDays className="h-4 w-4" />
                {t('home.openCalendar')}
              </Link>
            </Button>
          </div>

          <div className="rounded-lg border border-slate-200 divide-y divide-slate-200 overflow-hidden">
            {upcoming.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">{t('calendar.noEvents')}</p>
            ) : (
              upcoming.map((ev) => (
                <Link
                  key={ev.id}
                  to={`/courses/${ev.slug}`}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 sm:p-5 bg-white hover:bg-slate-50 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-blue-900">
                        {lang === 'zh-HK' ? ev.subject_name_zh : ev.subject_name_en}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{lang === 'zh-HK' ? ev.level_name_zh : ev.level_name_en}</span>
                      {ev.course_type === 'special' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-800 font-semibold">
                            {ev.season_tag ? `${ev.season_tag} ` : ''}
                            {t('common.specialCourse')}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="font-display font-semibold text-slate-900">
                      {lang === 'zh-HK' ? ev.title_zh : ev.title_en}
                    </p>
                    <p className="text-xs text-slate-500">
                      {lang === 'zh-HK' ? ev.session_label_zh : ev.session_label_en} ·{' '}
                      {lang === 'zh-HK' ? ev.venue_zh : ev.venue_en}
                    </p>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-6 shrink-0">
                    <div className="text-left md:text-right font-mono-tabular text-xs">
                      <p className="font-semibold text-slate-900">{formatHktDate(ev.start_at, lang)}</p>
                      <p className="text-slate-500">{formatHktTimeRange(ev.start_at, ev.end_at, lang)}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 6. Contact & Location Summary */}
      <section className="bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-3">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {t('home.contactCtaTitle')}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {t('home.contactCtaDesc')}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button asChild>
                  <Link to="/contact">{t('home.contactUsBtn')}</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/faq">{t('nav.faq')}</Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-slate-700">
              <div className="space-y-1">
                <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-blue-900" />
                  {t('contact.addressLabel')}
                </p>
                <p className="text-slate-600">
                  {lang === 'zh-HK' ? contact?.addressZh : contact?.addressEn}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-blue-900" />
                  {t('contact.hoursLabel')}
                </p>
                <p className="text-slate-600">
                  {lang === 'zh-HK' ? contact?.hoursZh : contact?.hoursEn}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-blue-900" />
                  {t('contact.emailLabel')}
                </p>
                <p className="text-slate-600 font-mono-tabular">{contact?.email}</p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Phone className="h-4 w-4 text-blue-900" />
                  {t('contact.phoneLabel')}
                </p>
                <p className="text-slate-600 font-mono-tabular">{contact?.phone}</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
