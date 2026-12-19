import React, {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import FullCalendar from '@fullcalendar/react';
import type {EventClickInfo} from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import listPlugin from '@fullcalendar/react/list';
import interactionPlugin from '@fullcalendar/react/interaction';
import zhTwLocale from '@fullcalendar/react/locales/zh-tw';
import classicTheme from '@fullcalendar/react/themes/classic';
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/theme.css';
import {ArrowRight, Clock, MapPin} from 'lucide-react';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {formatHktDate, formatHktTimeRange} from '../../lib/format';
import {PageMeta} from '../../components/common/PageMeta';
import {Button} from '../../components/ui/button';
import {Dialog, DialogContent, DialogHeader, DialogTitle} from '../../components/ui/overlays';

interface PublicCalendarEvent {
  id: string;
  course_id: string;
  session_label_zh: string;
  session_label_en: string;
  start_at: string;
  end_at: string;
  timezone: string;
  session_status: 'scheduled' | 'cancelled' | 'rescheduled';
  venue_override_zh: string | null;
  venue_override_en: string | null;
  slug: string;
  title_zh: string;
  title_en: string;
  course_type: 'regular' | 'special';
  season_tag: string;
  week_number: number;
  session_number: number;
  enrolment_status: 'open' | 'full' | 'waitlist' | 'closed';
  max_capacity: number;
  waitlist_enabled: number;
  venue_zh: string;
  venue_en: string;
  subject_id: string;
  subject_code: string;
  subject_name_zh: string;
  subject_name_en: string;
  subject_color: string;
  level_id: string;
  level_code: string;
  level_name_zh: string;
  level_name_en: string;
  active_registrations_count: number;
}

export function CalendarPage() {
  const {t} = useTranslation();
  const {lang, subjects, levels} = useSite();
  const [events, setEvents] = useState<PublicCalendarEvent[]>([]);
  const [subjectId, setSubjectId] = useState('all');
  const [levelId, setLevelId] = useState('all');
  const [courseType, setCourseType] = useState('all');
  const [selectedEvent, setSelectedEvent] = useState<PublicCalendarEvent | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (subjectId !== 'all') params.set('subjectId', subjectId);
    if (levelId !== 'all') params.set('levelId', levelId);
    if (courseType !== 'all') params.set('courseType', courseType);

    apiFetch<{events: PublicCalendarEvent[]}>(`/api/public/calendar?${params.toString()}`)
      .then((res) => setEvents(res.events))
      .catch(() => {});
  }, [subjectId, levelId, courseType]);

  const fcEvents = useMemo(() => {
    return events.map((ev) => {
      const courseTitle = lang === 'zh-HK' ? ev.title_zh : ev.title_en;
      const prefix = ev.level_code ? `[${ev.level_code}] ` : '';
      const isSpecial = ev.course_type === 'special';
      const isCancelled = ev.session_status === 'cancelled';

      return {
        id: ev.id,
        title: `${isCancelled ? `[${t('calendar.cancelledTag')}] ` : ''}${prefix}${courseTitle}`,
        start: ev.start_at,
        end: ev.end_at,
        backgroundColor: isCancelled ? '#64748B' : isSpecial ? '#B45309' : ev.subject_color || '#1E3A8A',
        borderColor: 'transparent',
        textColor: '#FFFFFF',
        extendedProps: ev,
      };
    });
  }, [events, lang, t]);

  const handleEventClick = (arg: EventClickInfo) => {
    const ev = arg.event.extendedProps as PublicCalendarEvent;
    setSelectedEvent(ev);
  };

  const seatsLeft = selectedEvent
    ? Math.max(0, selectedEvent.max_capacity - Number(selectedEvent.active_registrations_count ?? 0))
    : 0;

  return (
    <>
      <PageMeta
        titleZh="公開課程時間表｜李Sir教室"
        titleEn="Course Calendar | Li Sir Classroom"
        descriptionZh="查閱李Sir教室數學及物理常規班與特別專題班的月曆、週曆及即將開課時間表（香港時間）。"
        descriptionEn="Interactive public calendar for Li Sir Classroom regular and special Mathematics & Physics classes in Hong Kong time."
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">
              {t('calendar.title')}
            </h1>
            <p className="text-slate-600">{t('calendar.subtitle')}</p>
          </div>
          <p className="text-xs font-medium text-slate-500 font-mono-tabular">
            {t('common.timezoneNotice')}
          </p>
        </header>

        {/* Subject, Level & Course Type Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">
                {t('courses.filterSubject')}:
              </span>
              <div className="inline-flex rounded-md bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setSubjectId('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                    subjectId === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {t('common.all')}
                </button>
                {subjects.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSubjectId(sub.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                      subjectId === sub.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {lang === 'zh-HK' ? sub.name_zh : sub.name_en}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">
                {t('courses.filterLevel')}:
              </span>
              <div className="inline-flex rounded-md bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setLevelId('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                    levelId === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {t('common.all')}
                </button>
                {levels.map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setLevelId(lvl.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                      levelId === lvl.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {lvl.code}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">
                {t('courses.filterType')}:
              </span>
              <div className="inline-flex rounded-md bg-slate-100 p-1">
                {[
                  {id: 'all', label: t('common.all')},
                  {id: 'regular', label: t('common.regularCourse')},
                  {id: 'special', label: t('common.specialCourse')},
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCourseType(opt.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                      courseType === opt.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Color Legend (plain text + swatch, zero pills) */}
          <div className="flex items-center gap-4 text-xs text-slate-600">
            {subjects.map((sub) => (
              <span key={sub.id} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{backgroundColor: sub.accent_color}}
                />
                {lang === 'zh-HK' ? sub.name_zh : sub.name_en}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-700" />
              {t('common.specialCourse')}
            </span>
          </div>
        </div>

        {/* FullCalendar Surface */}
        <div className="rounded-lg border border-slate-200 bg-white p-3 sm:p-6">
          <FullCalendar
            plugins={[classicTheme, dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            timeZone="Asia/Hong_Kong"
            locale={lang === 'zh-HK' ? zhTwLocale : undefined}
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,timeGridWeek,listMonth',
            }}
            todayText={lang === 'zh-HK' ? '今天' : 'Today'}
            monthText={lang === 'zh-HK' ? '月曆' : 'Month'}
            weekTextLong={lang === 'zh-HK' ? '週曆' : 'Week'}
            listText={lang === 'zh-HK' ? '課程列表' : 'Upcoming List'}
            height="auto"
            events={fcEvents}
            eventClick={handleEventClick}
            eventTimeFormat={{
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            }}
          />
        </div>
      </div>

      {/* Selected Session Quick Modal */}
      <Dialog open={Boolean(selectedEvent)} onOpenChange={(open) => !open && setSelectedEvent(null)}>
        <DialogContent>
          {selectedEvent && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-semibold text-blue-900">
                    {lang === 'zh-HK' ? selectedEvent.subject_name_zh : selectedEvent.subject_name_en}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {lang === 'zh-HK' ? selectedEvent.level_name_zh : selectedEvent.level_name_en}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t('common.week', {n: selectedEvent.week_number})} /{' '}
                    {t('common.session', {n: selectedEvent.session_number})}
                  </span>
                </div>
                <DialogTitle>
                  {lang === 'zh-HK' ? selectedEvent.title_zh : selectedEvent.title_en}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4 text-sm text-slate-700">
                <p className="font-medium text-slate-900">
                  {lang === 'zh-HK' ? selectedEvent.session_label_zh : selectedEvent.session_label_en}
                </p>

                <div className="space-y-2 border-t border-b border-slate-100 py-3">
                  <p className="flex items-center gap-2 font-mono-tabular">
                    <Clock className="h-4 w-4 text-blue-900" />
                    {formatHktDate(selectedEvent.start_at, lang)} ·{' '}
                    {formatHktTimeRange(selectedEvent.start_at, selectedEvent.end_at, lang)}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-blue-900" />
                    {lang === 'zh-HK'
                      ? selectedEvent.venue_override_zh || selectedEvent.venue_zh
                      : selectedEvent.venue_override_en || selectedEvent.venue_en}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">{t('courses.capacity')}</span>
                  <span className="font-semibold text-slate-900 font-mono-tabular">
                    {selectedEvent.enrolment_status === 'closed'
                      ? t('enrolmentStatus.closed')
                      : seatsLeft > 0
                        ? `${t('common.seatsLeft', {n: seatsLeft})} (${seatsLeft}/${selectedEvent.max_capacity})`
                        : selectedEvent.waitlist_enabled
                          ? t('enrolmentStatus.waitlist')
                          : t('enrolmentStatus.full')}
                  </span>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Button asChild className="flex-1">
                    <Link to={`/courses/${selectedEvent.slug}`}>
                      {lang === 'zh-HK' ? '查看課程詳情及報名' : 'View Course Details & Register'}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  {selectedEvent.enrolment_status !== 'closed' &&
                    (seatsLeft > 0 || selectedEvent.waitlist_enabled === 1) && (
                      <Button asChild variant="outline">
                        <Link to={`/register?courseId=${encodeURIComponent(selectedEvent.course_id)}`}>
                          {t('courses.registerNow')}
                        </Link>
                      </Button>
                    )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
