import React, {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import type {Course} from '../../shared/types';
import {PageMeta} from '../../components/common/PageMeta';
import {CourseCard} from '../../components/courses/CourseCard';

export function CoursesPage() {
  const {t} = useTranslation();
  const {lang, subjects, levels} = useSite();
  const [subjectId, setSubjectId] = useState('all');
  const [levelId, setLevelId] = useState('all');
  const [courseType, setCourseType] = useState('all');
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (subjectId !== 'all') params.set('subjectId', subjectId);
    if (levelId !== 'all') params.set('levelId', levelId);
    if (courseType !== 'all') params.set('courseType', courseType);

    apiFetch<{courses: Course[]}>(`/api/public/courses?${params.toString()}`)
      .then((res) => {
        if (active) setCourses(res.courses);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [subjectId, levelId, courseType]);

  return (
    <>
      <PageMeta
        titleZh="課程一覽｜李Sir教室"
        titleEn="Courses | Li Sir Classroom"
        descriptionZh="瀏覽李Sir教室中四至中六數學及物理常規與特別面授課程。"
        descriptionEn="Browse S4–S6 Mathematics and Physics regular and special face-to-face courses at Li Sir Classroom."
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <header className="space-y-2 border-b border-slate-200 pb-6">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">
            {t('courses.title')}
          </h1>
          <p className="text-slate-600">{t('courses.subtitle')}</p>
        </header>

        {/* Interactive Filter Controls */}
        <div className="flex flex-wrap items-center gap-6 bg-white rounded-lg border border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 mr-1">
              {t('courses.filterSubject')}:
            </span>
            <div className="inline-flex rounded-md bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSubjectId('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  subjectId === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('common.all')}
              </button>
              {subjects.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSubjectId(sub.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    subjectId === sub.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'zh-HK' ? sub.name_zh : sub.name_en}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 mr-1">
              {t('courses.filterLevel')}:
            </span>
            <div className="inline-flex rounded-md bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setLevelId('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  levelId === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('common.all')}
              </button>
              {levels.map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setLevelId(lvl.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    levelId === lvl.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lvl.code}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 mr-1">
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
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    courseType === opt.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 rounded-lg border border-slate-200 bg-white animate-pulse" />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-12 text-center text-slate-500">
            {t('courses.empty')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
