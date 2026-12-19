import React, {useEffect, useState} from 'react';
import {Link, useParams} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {ArrowLeft, CalendarDays, Clock, MapPin, UserCheck, Users} from 'lucide-react';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {formatHkdFee, formatHktDate, formatHktTimeRange} from '../../lib/format';
import type {Course} from '../../shared/types';
import {PageMeta} from '../../components/common/PageMeta';
import {ResilientImage, resolveCourseImageUrl} from '../../components/common/ResilientImage';
import {Button} from '../../components/ui/button';

export function CourseDetailPage() {
  const {slug} = useParams<{slug: string}>();
  const {t} = useTranslation();
  const {lang} = useSite();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    apiFetch<{course: Course}>(`/api/public/courses/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (active) {
          setCourse(res.course);
          setNotFound(false);
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <div className="h-64 rounded-lg border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (notFound || !course) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          {lang === 'zh-HK' ? '找不到課程或課程尚未公開' : 'Course Not Found'}
        </h1>
        <Button asChild variant="outline">
          <Link to="/courses">{t('home.viewAllCourses')}</Link>
        </Button>
      </div>
    );
  }

  const title = lang === 'zh-HK' ? course.title_zh : course.title_en;
  const desc = lang === 'zh-HK' ? course.description_zh : course.description_en;
  const rationale = lang === 'zh-HK' ? course.rationale_zh : course.rationale_en;
  const objectives = lang === 'zh-HK' ? course.objectives_zh : course.objectives_en;
  const venue = lang === 'zh-HK' ? course.venue_zh : course.venue_en;
  const teacher = lang === 'zh-HK' ? course.teacher_info_zh : course.teacher_info_en;
  const subjectName = lang === 'zh-HK' ? course.subject_name_zh : course.subject_name_en;
  const levelName = lang === 'zh-HK' ? course.level_name_zh : course.level_name_en;

  const activeCount = Number(course.active_registrations_count ?? 0);
  const seatsLeft = Math.max(0, course.max_capacity - activeCount);
  const isClosed = course.enrolment_status === 'closed';
  const isFullNoWaitlist = (seatsLeft === 0 || course.enrolment_status === 'full') && course.waitlist_enabled !== 1;
  const isWaitlist = !isClosed && !isFullNoWaitlist && (seatsLeft === 0 || course.enrolment_status === 'waitlist');

  return (
    <>
      <PageMeta
        titleZh={`${course.title_zh}｜李Sir教室`}
        titleEn={`${course.title_en} | Li Sir Classroom`}
        descriptionZh={course.description_zh}
        descriptionEn={course.description_en}
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'Course',
          name: title,
          description: desc,
          provider: {
            '@type': 'EducationalOrganization',
            name: 'Li Sir Classroom 李Sir教室',
          },
        }}
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-8">
        <div>
          <Link
            to="/calendar"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-900"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('nav.calendar')}
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Course Content */}
          <div className="lg:col-span-8 space-y-8">
            <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="aspect-[16/9] bg-slate-100">
                <ResilientImage
                  src={resolveCourseImageUrl(course.image_r2_key, course.subject_code)}
                  alt={title}
                  fallbackTitle={title}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-6 sm:p-8 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                  <span className="text-blue-900 font-semibold">{subjectName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{levelName}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t('common.week', {n: course.week_number})} / {t('common.session', {n: course.session_number})}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {course.course_type === 'special'
                      ? `${course.season_tag ? `${course.season_tag} ` : ''}${t('common.specialCourse')}`
                      : t('common.regularCourse')}
                  </span>
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
                  {title}
                </h1>

                <p className="text-base text-slate-700 leading-relaxed whitespace-pre-line">{desc}</p>
              </div>
            </div>

            {rationale && (
              <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-2">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {t('courses.rationale')}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
                  {rationale}
                </p>
              </section>
            )}

            {objectives && (
              <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-2">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {t('courses.objectives')}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
                  {objectives}
                </p>
              </section>
            )}

            <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {t('courses.scheduleHeading')}
                </h2>
                <span className="text-xs text-slate-500">Asia/Hong_Kong</span>
              </div>

              {(course.sessions ?? []).length === 0 ? (
                <p className="text-sm text-slate-500">
                  {lang === 'zh-HK' ? '暫未編排具體上課日期。' : 'No class sessions scheduled yet.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 border-t border-slate-200">
                  {(course.sessions ?? []).map((s) => (
                    <div key={s.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-sm text-slate-900">
                          {lang === 'zh-HK' ? s.session_label_zh || title : s.session_label_en || title}
                        </p>
                        {(s.venue_override_zh || s.venue_override_en) && (
                          <p className="text-xs text-slate-500">
                            {lang === 'zh-HK' ? s.venue_override_zh : s.venue_override_en}
                          </p>
                        )}
                      </div>
                      <div className="font-mono-tabular text-xs text-slate-700 flex items-center gap-3">
                        <span>{formatHktDate(s.start_at, lang)}</span>
                        <span>{formatHktTimeRange(s.start_at, s.end_at, lang)}</span>
                        {s.status !== 'scheduled' && (
                          <span className="font-semibold text-amber-800">
                            {s.status === 'cancelled' ? t('calendar.cancelledTag') : t('calendar.rescheduledTag')}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Enrolment Sidebar */}
          <aside className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-6 space-y-5 lg:sticky lg:top-24">
            <div className="space-y-1 border-b border-slate-100 pb-4">
              <p className="text-xs font-medium text-slate-500">{t('courses.fee')}</p>
              <p className="font-display text-2xl font-bold text-slate-900 font-mono-tabular">
                {formatHkdFee(course.fee_hkd, course.fee_note_zh, course.fee_note_en, lang)}
              </p>
            </div>

            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-blue-900 shrink-0 mt-0.5" />
                <div>
                  <dt className="text-xs text-slate-500">{lang === 'zh-HK' ? '每節課時' : 'Duration'}</dt>
                  <dd className="font-medium text-slate-800 font-mono-tabular">
                    {t('common.minutes', {n: course.duration_minutes})}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-blue-900 shrink-0 mt-0.5" />
                <div>
                  <dt className="text-xs text-slate-500">{t('courses.venue')}</dt>
                  <dd className="font-medium text-slate-800">{venue}</dd>
                </div>
              </div>

              {teacher && (
                <div className="flex items-start gap-2.5">
                  <UserCheck className="h-4 w-4 text-blue-900 shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-xs text-slate-500">{t('courses.teacher')}</dt>
                    <dd className="font-medium text-slate-800">{teacher}</dd>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2.5">
                <Users className="h-4 w-4 text-blue-900 shrink-0 mt-0.5" />
                <div>
                  <dt className="text-xs text-slate-500">{t('courses.capacity')}</dt>
                  <dd className="font-medium text-slate-800 font-mono-tabular">
                    {isClosed
                      ? t('enrolmentStatus.closed')
                      : isWaitlist
                        ? t('enrolmentStatus.waitlist')
                        : isFullNoWaitlist
                          ? t('enrolmentStatus.full')
                          : `${t('common.seatsLeft', {n: seatsLeft})} (${seatsLeft}/${course.max_capacity})`}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="pt-2 space-y-3">
              {isClosed || isFullNoWaitlist ? (
                <div className="rounded-md bg-slate-100 p-3 text-xs text-slate-600">
                  {t('courses.closedNotice')}
                </div>
              ) : (
                <Button asChild size="lg" className="w-full">
                  <Link to={`/register?courseId=${encodeURIComponent(course.id)}`}>
                    {isWaitlist ? t('courses.joinWaitlist') : t('courses.registerNow')}
                  </Link>
                </Button>
              )}

              <Button asChild variant="outline" size="sm" className="w-full">
                <Link to="/calendar">
                  <CalendarDays className="h-4 w-4" />
                  {t('home.openCalendar')}
                </Link>
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
