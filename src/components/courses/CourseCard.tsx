import React from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {ArrowRight} from 'lucide-react';
import {useSite} from '../../context/SiteContext';
import {formatHkdFee, formatHktDate, formatHktTimeRange} from '../../lib/format';
import type {Course} from '../../shared/types';
import {Button} from '../ui/button';
import {ResilientImage, resolveCourseImageUrl} from '../common/ResilientImage';

export function CourseCard({course}: {course: Course}) {
  const {t} = useTranslation();
  const {lang} = useSite();

  const title = lang === 'zh-HK' ? course.title_zh : course.title_en;
  const desc = lang === 'zh-HK' ? course.description_zh : course.description_en;
  const subjectName = lang === 'zh-HK' ? course.subject_name_zh : course.subject_name_en;
  const levelName = lang === 'zh-HK' ? course.level_name_zh : course.level_name_en;
  const venue = lang === 'zh-HK' ? course.venue_zh : course.venue_en;

  const activeCount = Number(course.active_registrations_count ?? 0);
  const seatsRemaining = Math.max(0, course.max_capacity - activeCount);
  const nextSession = course.sessions?.[0];

  const statusText =
    course.enrolment_status === 'closed'
      ? t('enrolmentStatus.closed')
      : seatsRemaining === 0
        ? course.waitlist_enabled
          ? t('enrolmentStatus.waitlist')
          : t('enrolmentStatus.full')
        : t(`enrolmentStatus.${course.enrolment_status}`);

  return (
    <article className="flex flex-col rounded-lg border border-slate-200 bg-white overflow-hidden transition-colors hover:border-slate-300">
      <Link to={`/courses/${course.slug}`} className="block aspect-[16/9] overflow-hidden bg-slate-100">
        <ResilientImage
          src={resolveCourseImageUrl(course.image_r2_key, course.subject_code)}
          alt={title}
          fallbackTitle={title}
          className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
        />
      </Link>

      <div className="flex flex-1 flex-col p-5 gap-3">
        {/* Zero-pill metadata line */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
          <span className="text-blue-900 font-semibold">{subjectName}</span>
          <span aria-hidden="true">·</span>
          <span>{levelName}</span>
          <span aria-hidden="true">·</span>
          <span>
            {t('common.week', {n: course.week_number})} / {t('common.session', {n: course.session_number})}
          </span>
          {course.course_type === 'special' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-800 font-semibold">
                {course.season_tag ? `${course.season_tag} ` : ''}
                {t('common.specialCourse')}
              </span>
            </>
          )}
        </div>

        <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
          <Link to={`/courses/${course.slug}`} className="hover:text-blue-900 transition-colors">
            {title}
          </Link>
        </h3>

        <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">{desc}</p>

        <dl className="mt-auto pt-3 border-t border-slate-100 grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
          <div>
            <dt className="text-slate-400">{t('courses.scheduleHeading')}</dt>
            <dd className="text-slate-800 font-medium font-mono-tabular mt-0.5">
              {nextSession
                ? `${formatHktDate(nextSession.start_at, lang)} · ${formatHktTimeRange(nextSession.start_at, nextSession.end_at, lang)}`
                : t('common.minutes', {n: course.duration_minutes})}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">{t('courses.fee')}</dt>
            <dd className="text-slate-800 font-medium font-mono-tabular mt-0.5">
              {formatHkdFee(course.fee_hkd, course.fee_note_zh, course.fee_note_en, lang)}
            </dd>
          </div>
          <div className="col-span-2 flex items-center justify-between text-xs pt-1">
            <span className="text-slate-500 truncate max-w-[60%]" title={venue}>
              {venue}
            </span>
            <span
              className={`font-semibold whitespace-nowrap ${
                course.enrolment_status === 'closed'
                  ? 'text-slate-500'
                  : seatsRemaining > 0
                    ? 'text-emerald-700'
                    : 'text-amber-800'
              }`}
            >
              {statusText}
              {seatsRemaining > 0 && course.enrolment_status === 'open'
                ? ` (${seatsRemaining}/${course.max_capacity})`
                : ''}
            </span>
          </div>
        </dl>

        <div className="pt-2 flex items-center gap-3">
          <Button asChild className="w-full" size="sm">
            <Link to={`/courses/${course.slug}`}>
              {t('courses.registerNow')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
